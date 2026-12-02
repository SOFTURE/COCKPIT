// PL-2: the owner's picks in Next: their order across projects, stale picks dropped on read, a promoted or started
// pick leaving Next, and which items may be picked.
import { describe, expect, it } from "vitest";
import { buildPlanBoard, planPickKey, type PlanRead } from "../../src/plan/build-plan-board.ts";
import { findStalePicks, isPickable, mergePickOrder, type PickRef } from "../../src/plan/plan-picks.ts";
import { formatPromotionMarker } from "../../src/roadmap/promotion-marker.ts";
import type { ProjectState } from "../../src/state/state-schema.ts";
import { createStateFixture } from "../support/state-fixture.ts";

function queued(slug: string, items: readonly [string, string][]): ProjectState["queued"][number] {
  return {
    slug,
    title: `Title ${slug}`,
    status: "queued",
    path: `context/foundation/roadmaps/${slug}.md`,
    start_condition: null,
    done: 0,
    total: items.length,
    items: items.map(([id, status]) => ({ id, change_id: null, outcome: `outcome of ${id}`, status })),
  };
}

function promotion(number: number, roadmap: string, item: string | null) {
  return { number, title: "promote", state: "open", body: formatPromotionMarker({ roadmap, item }), url: `https://forge.example.test/issues/${String(number)}`, createdAt: "2026-12-01T10:00:00Z", closedAt: null };
}

const ALPHA_STATE = createStateFixture({
  active_roadmap: null,
  queued: [
    queued("alpha-v2", [
      ["AV-1", "ready"],
      ["AV-2", "ready"],
      ["AV-3", "in_progress"],
      ["AV-4", "done"],
      ["AV-5", "dropped"],
    ]),
    queued("later", [["LT-1", "blocked (owner: someday)"]]),
  ],
});

const BETA_STATE = createStateFixture({ active_roadmap: null, queued: [queued("beta-v2", [["BE-1", "ready"], ["BE-2", "proposed"]])] });

const PROJECTS = [
  { key: "k-alpha", fullName: "example-org/alpha-app", groupId: 1 },
  { key: "k-beta", fullName: "example-org/beta-app", groupId: 2 },
  { key: "k-gamma", fullName: "example-org/gamma-app", groupId: 1 },
];

const READS: PlanRead[] = [
  { key: "k-alpha", state: ALPHA_STATE, issues: [promotion(7, "alpha-v2", "AV-2")] },
  { key: "k-beta", state: BETA_STATE, issues: [] },
  { key: "k-gamma", state: null, issues: [] },
];

function pick(repositoryKey: string, roadmapSlug: string, itemId: string): PickRef {
  return { repositoryKey, roadmapSlug, itemId };
}

function key(ref: PickRef): string {
  return planPickKey(ref.repositoryKey, ref.roadmapSlug, ref.itemId);
}

function nextGroups(picks: readonly PickRef[], filter: Parameters<typeof buildPlanBoard>[0]["filter"] = { kind: "all" }) {
  const board = buildPlanBoard({ projects: PROJECTS, reads: READS, filter, picks: picks.map(key) });
  const next = board.columns.find((column) => column.key === "next");
  return { count: next?.count, groups: (next?.groups ?? []).map((group) => [`${group.projectName}#${group.slug}`, ...group.cards.map((card) => card.id)]), board };
}

describe("Next on the board", () => {
  it("shows the picks in the owner's order across projects, one group per run of the same roadmap", () => {
    const picks = [pick("k-alpha", "alpha-v2", "AV-1"), pick("k-beta", "beta-v2", "BE-2"), pick("k-beta", "beta-v2", "BE-1"), pick("k-alpha", "later", "LT-1")];
    expect(nextGroups(picks)).toMatchObject({
      count: 4,
      groups: [
        ["example-org/alpha-app#alpha-v2", "AV-1"],
        ["example-org/beta-app#beta-v2", "BE-2", "BE-1"],
        ["example-org/alpha-app#later", "LT-1"],
      ],
    });
  });

  it("follows a new order: the last pick first", () => {
    const picks = [pick("k-alpha", "later", "LT-1"), pick("k-alpha", "alpha-v2", "AV-1"), pick("k-beta", "beta-v2", "BE-1")];
    expect(nextGroups(picks).groups).toEqual([["example-org/alpha-app#later", "LT-1"], ["example-org/alpha-app#alpha-v2", "AV-1"], ["example-org/beta-app#beta-v2", "BE-1"]]);
  });

  it("takes a picked item out of Backlog", () => {
    const { board } = nextGroups([pick("k-alpha", "alpha-v2", "AV-1")]);
    const backlog = board.columns.find((column) => column.key === "backlog");
    expect(backlog?.groups.map((group) => [group.slug, ...group.cards.map((card) => card.id)])).toEqual([["later", "LT-1"], ["beta-v2", "BE-1", "BE-2"]]);
  });

  it("leaves a promoted pick in Sent and a started one in In progress, not in Next", () => {
    const { groups, board } = nextGroups([pick("k-alpha", "alpha-v2", "AV-2"), pick("k-alpha", "alpha-v2", "AV-3")]);
    expect(groups).toEqual([]);
    expect(board.columns.find((column) => column.key === "sent")?.groups[0]?.cards.map((card) => card.id)).toEqual(["AV-2"]);
    expect(board.columns.find((column) => column.key === "in_progress")?.groups[0]?.cards.map((card) => card.id)).toEqual(["AV-3"]);
  });

  it("shows only the filtered group's picks, in the same order", () => {
    const picks = [pick("k-beta", "beta-v2", "BE-1"), pick("k-alpha", "alpha-v2", "AV-1"), pick("k-alpha", "later", "LT-1")];
    expect(nextGroups(picks, { kind: "group", id: 1 }).groups).toEqual([["example-org/alpha-app#alpha-v2", "AV-1"], ["example-org/alpha-app#later", "LT-1"]]);
  });

  it("is empty with no picks", () => {
    expect(nextGroups([])).toMatchObject({ count: 0, groups: [] });
  });
});

describe("findStalePicks", () => {
  it("keeps picks that sit in Next", () => {
    const picks = [pick("k-alpha", "alpha-v2", "AV-1"), pick("k-beta", "beta-v2", "BE-1"), pick("k-alpha", "later", "LT-1")];
    expect(findStalePicks({ reads: READS, picks })).toEqual([]);
  });

  it("drops a pick that was promoted, started, done, dropped, or whose item or roadmap is gone", () => {
    const stale = [
      pick("k-alpha", "alpha-v2", "AV-2"),
      pick("k-alpha", "alpha-v2", "AV-3"),
      pick("k-alpha", "alpha-v2", "AV-4"),
      pick("k-alpha", "alpha-v2", "AV-5"),
      pick("k-alpha", "alpha-v2", "AV-9"),
      pick("k-beta", "beta-v1", "BE-1"),
    ];
    expect(findStalePicks({ reads: READS, picks: [pick("k-alpha", "alpha-v2", "AV-1"), ...stale] })).toEqual(stale);
  });

  it("drops every pick of a roadmap that became the active one", () => {
    const activeBeta = createStateFixture({
      active_roadmap: {
        slug: "beta-v2", title: "Beta v2", status: "ready", version: "1", path: "context/foundation/roadmap.md", done: 0, total: 1,
        items: [{ id: "BE-1", change_id: null, outcome: "o", status: "ready", stage: null, since: null, detail: null, prerequisites: [], mode: "autonomous" }],
      },
      queued: [],
    });
    const picks = [pick("k-beta", "beta-v2", "BE-1")];
    expect(findStalePicks({ reads: [{ key: "k-beta", state: activeBeta, issues: [] }], picks })).toEqual(picks);
  });

  it("keeps the picks of a project whose state does not read or was never read", () => {
    const picks = [pick("k-gamma", "gamma-v2", "GM-1"), pick("k-delta", "delta-v2", "DL-1")];
    expect(findStalePicks({ reads: READS, picks })).toEqual([]);
  });

  it("returns the caller's own pick objects", () => {
    const row = { ...pick("k-alpha", "alpha-v2", "AV-4"), position: 3 };
    expect(findStalePicks({ reads: READS, picks: [row] })[0]).toBe(row);
  });
});

describe("isPickable", () => {
  const alpha = READS[0];

  it("allows an item in Backlog, the put-off roadmap's too", () => {
    expect(isPickable(alpha, pick("k-alpha", "alpha-v2", "AV-1"))).toBe(true);
    expect(isPickable(alpha, pick("k-alpha", "later", "LT-1"))).toBe(true);
  });

  it("refuses a promoted, started, done or unknown item, and a project with no readable state", () => {
    expect(isPickable(alpha, pick("k-alpha", "alpha-v2", "AV-2"))).toBe(false);
    expect(isPickable(alpha, pick("k-alpha", "alpha-v2", "AV-3"))).toBe(false);
    expect(isPickable(alpha, pick("k-alpha", "alpha-v2", "AV-4"))).toBe(false);
    expect(isPickable(alpha, pick("k-alpha", "alpha-v2", "AV-9"))).toBe(false);
    expect(isPickable(alpha, pick("k-alpha", "alpha-v9", "AV-1"))).toBe(false);
    expect(isPickable(READS[2], pick("k-gamma", "gamma-v2", "GM-1"))).toBe(false);
    expect(isPickable(undefined, pick("k-delta", "delta-v2", "DL-1"))).toBe(false);
  });
});

describe("mergePickOrder", () => {
  const all = ["a", "b", "c", "d", "e"];

  it("takes the new order when every pick is shown", () => {
    expect(mergePickOrder(all, ["e", "a", "b", "c", "d"])).toEqual(["e", "a", "b", "c", "d"]);
    expect(mergePickOrder(all, ["b", "c", "d", "e", "a"])).toEqual(["b", "c", "d", "e", "a"]);
    expect(mergePickOrder(all, all)).toEqual(all);
  });

  it("puts the shown picks in their new order into the places they held, the hidden ones stay", () => {
    expect(mergePickOrder(all, ["d", "b"])).toEqual(["a", "d", "c", "b", "e"]);
    expect(mergePickOrder(all, ["e", "c", "a"])).toEqual(["e", "b", "c", "d", "a"]);
  });

  it("ignores keys that are not picked and repeated keys", () => {
    expect(mergePickOrder(all, ["x", "d", "b", "d"])).toEqual(["a", "d", "c", "b", "e"]);
    expect(mergePickOrder([], ["x"])).toEqual([]);
  });
});
