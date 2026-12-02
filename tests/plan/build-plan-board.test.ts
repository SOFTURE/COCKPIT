import { describe, expect, it } from "vitest";
import { buildPlanBoard, planPickKey, type PlanRead } from "../../src/plan/build-plan-board.ts";
import type { ProjectState } from "../../src/state/state-schema.ts";
import { formatPromotionMarker } from "../../src/roadmap/promotion-marker.ts";
import { createStateFixture } from "../support/state-fixture.ts";

type ActiveItem = NonNullable<ProjectState["active_roadmap"]>["items"][number];

function activeItem(id: string, status: string, extra: Partial<ActiveItem> = {}): ActiveItem {
  return { id, change_id: null, outcome: `outcome of ${id}`, status, stage: null, since: null, detail: null, prerequisites: [], mode: "autonomous", ...extra };
}

function queued(slug: string, items: readonly [string, string][]): ProjectState["queued"][number] {
  return {
    slug,
    title: `Title ${slug}`,
    status: "queued",
    path: `context/foundation/roadmaps/${slug}.md`,
    start_condition: null,
    done: items.filter(([, status]) => status.startsWith("done")).length,
    total: items.length,
    items: items.map(([id, status]) => ({ id, change_id: null, outcome: `outcome of ${id}`, status })),
  };
}

function promotionIssue(number: number, roadmap: string, item: string | null, state: "open" | "closed" = "open") {
  return {
    number,
    title: `promote ${item ?? roadmap}`,
    state,
    body: `text\n${formatPromotionMarker({ roadmap, item })}`,
    url: `https://forge.example.test/example-org/a/issues/${String(number)}`,
    createdAt: "2026-12-01T10:00:00Z",
    closedAt: null,
  };
}

const ALPHA_STATE = createStateFixture({
  active_roadmap: {
    slug: "alpha-v1",
    title: "Alpha v1",
    status: "ready",
    version: "1",
    path: "context/foundation/roadmap.md",
    done: 2,
    total: 6,
    items: [
      activeItem("AL-1", "done"),
      activeItem("AL-2", "done_code", { detail: "waiting: release" }),
      activeItem("AL-3", "in_progress", { stage: "implement 1/2" }),
      activeItem("AL-4", "ready", { prerequisites: ["AL-3"] }),
      activeItem("AL-5", "blocked", { detail: "SOFTURE/AI#1" }),
      activeItem("AL-6", "carried (to roadmaps/roadmap-later.md LT-9)"),
    ],
  },
  queued: [
    queued("alpha-v2", [
      ["AV-1", "ready"],
      ["AV-2", "proposed"],
      ["AV-3", "blocked (owner: pick a provider)"],
      ["AV-4", "dropped"],
    ]),
    queued("later", [
      ["LT-1", "blocked (owner: someday)"],
      ["LT-2", "done"],
    ]),
  ],
});

const BETA_STATE = createStateFixture({
  active_roadmap: null,
  queued: [queued("beta-v2", [["BE-1", "ready"], ["BE-2", "ready"]])],
});

const PROJECTS = [
  { key: "k-alpha", fullName: "example-org/alpha-app", groupId: 1 },
  { key: "k-beta", fullName: "example-org/beta-app", groupId: null },
  { key: "k-gamma", fullName: "example-org/gamma-app", groupId: 1 },
];

const READS: PlanRead[] = [
  { key: "k-alpha", state: ALPHA_STATE, issues: [promotionIssue(7, "alpha-v2", "AV-2"), promotionIssue(8, "alpha-v2", "AV-1", "closed")] },
  { key: "k-beta", state: BETA_STATE, issues: [promotionIssue(3, "beta-v2", null)] },
  { key: "k-gamma", state: null, issues: [] },
];

function cardIds(board: ReturnType<typeof buildPlanBoard>, column: string): string[][] {
  return (board.columns.find((entry) => entry.key === column)?.groups ?? []).map((group) => [`${group.projectName}#${group.slug}`, ...group.cards.map((card) => card.id)]);
}

describe("buildPlanBoard", () => {
  const board = buildPlanBoard({ projects: PROJECTS, reads: READS, filter: { kind: "all" } });

  it("lists the five columns in order with their counts", () => {
    expect(board.columns.map((column) => [column.key, column.count])).toEqual([
      ["backlog", 3],
      ["next", 0],
      ["sent", 5],
      ["in_progress", 1],
      ["done", 3],
    ]);
  });

  it("groups each column's cards by roadmap in overview order", () => {
    expect(cardIds(board, "backlog")).toEqual([
      ["example-org/alpha-app#alpha-v2", "AV-1", "AV-3"],
      ["example-org/alpha-app#later", "LT-1"],
    ]);
    expect(cardIds(board, "sent")).toEqual([
      ["example-org/alpha-app#alpha-v1", "AL-4", "AL-5"],
      ["example-org/alpha-app#alpha-v2", "AV-2"],
      ["example-org/beta-app#beta-v2", "BE-1", "BE-2"],
    ]);
    expect(cardIds(board, "in_progress")).toEqual([["example-org/alpha-app#alpha-v1", "AL-3"]]);
    expect(cardIds(board, "done")).toEqual([
      ["example-org/alpha-app#alpha-v1", "AL-1", "AL-2"],
      ["example-org/alpha-app#later", "LT-2"],
    ]);
    expect(cardIds(board, "next")).toEqual([]);
  });

  it("describes each roadmap group with its kind and progress", () => {
    const backlog = board.columns[0]?.groups ?? [];
    expect(backlog.map((group) => ({ kind: group.kind, title: group.title, done: group.done, total: group.total }))).toEqual([
      { kind: "queued", title: "Title alpha-v2", done: 0, total: 4 },
      { kind: "later", title: "Title later", done: 1, total: 2 },
    ]);
    expect(board.columns[2]?.groups[0]?.kind).toBe("active");
  });

  it("fills each card's stage, blocked reason, deploy wait, prerequisites and issue", () => {
    const cards = board.columns.flatMap((column) => column.groups.flatMap((group) => group.cards));
    const byId = new Map(cards.map((card) => [card.id, card]));
    expect(byId.get("AL-3")).toMatchObject({ status: "in_progress", stage: "implement 1/2", isBlocked: false, issue: null });
    expect(byId.get("AL-5")).toMatchObject({ status: "blocked", isBlocked: true, blockedReason: "SOFTURE/AI#1", issue: null });
    expect(byId.get("AV-3")).toMatchObject({ isBlocked: true, blockedReason: "owner: pick a provider" });
    expect(byId.get("AL-2")).toMatchObject({ waitsForDeploy: true, stage: null });
    expect(byId.get("AL-1")).toMatchObject({ waitsForDeploy: false });
    expect(byId.get("AL-4")?.prerequisites).toEqual(["AL-3"]);
    expect(byId.get("AV-2")?.issue).toEqual({ number: 7, url: "https://forge.example.test/example-org/a/issues/7" });
    expect(byId.get("BE-1")?.issue).toEqual({ number: 3, url: "https://forge.example.test/example-org/a/issues/3" });
    expect(byId.get("AV-1")?.issue).toBeNull();
  });

  it("leaves carried and dropped items off the board", () => {
    const ids = board.columns.flatMap((column) => column.groups.flatMap((group) => group.cards.map((card) => card.id)));
    expect(ids).not.toContain("AL-6");
    expect(ids).not.toContain("AV-4");
  });

  it("names a project whose state does not read", () => {
    expect(board.unreadable).toEqual([{ key: "k-gamma", fullName: "example-org/gamma-app" }]);
    const noRead = buildPlanBoard({ projects: [PROJECTS[2]!], reads: [], filter: { kind: "all" } });
    expect(noRead.unreadable.map((project) => project.key)).toEqual(["k-gamma"]);
    const invalid = buildPlanBoard({ projects: [PROJECTS[2]!], reads: [{ key: "k-gamma", state: { schema_version: 2 }, issues: "nope" }], filter: { kind: "all" } });
    expect(invalid.unreadable.map((project) => project.key)).toEqual(["k-gamma"]);
  });

  it("filters by one project group or by No group", () => {
    const groupOne = buildPlanBoard({ projects: PROJECTS, reads: READS, filter: { kind: "group", id: 1 } });
    expect(cardIds(groupOne, "sent").map((group) => group[0])).toEqual(["example-org/alpha-app#alpha-v1", "example-org/alpha-app#alpha-v2"]);
    expect(groupOne.unreadable.map((project) => project.key)).toEqual(["k-gamma"]);
    const ungrouped = buildPlanBoard({ projects: PROJECTS, reads: READS, filter: { kind: "none" } });
    expect(ungrouped.columns.map((column) => column.count)).toEqual([0, 0, 2, 0, 0]);
    expect(ungrouped.unreadable).toEqual([]);
    const unknown = buildPlanBoard({ projects: PROJECTS, reads: READS, filter: { kind: "group", id: 99 } });
    expect(unknown.columns.every((column) => column.count === 0 && column.groups.length === 0)).toBe(true);
  });

  it("puts a picked Backlog item in Next, and a picked item with a promotion stays in Sent", () => {
    const picks = new Set([planPickKey("k-alpha", "alpha-v2", "AV-1"), planPickKey("k-alpha", "alpha-v2", "AV-2")]);
    const picked = buildPlanBoard({ projects: PROJECTS, reads: READS, filter: { kind: "all" }, picks });
    expect(cardIds(picked, "next")).toEqual([["example-org/alpha-app#alpha-v2", "AV-1"]]);
    expect(cardIds(picked, "sent")[1]).toEqual(["example-org/alpha-app#alpha-v2", "AV-2"]);
  });

  it("builds an empty board with every column and no projects", () => {
    const empty = buildPlanBoard({ projects: [], reads: [], filter: { kind: "all" } });
    expect(empty.columns.map((column) => [column.key, column.count, column.groups.length])).toEqual([
      ["backlog", 0, 0],
      ["next", 0, 0],
      ["sent", 0, 0],
      ["in_progress", 0, 0],
      ["done", 0, 0],
    ]);
    expect(empty.unreadable).toEqual([]);
  });

  it("ignores stored issues that are not promotions or not well formed", () => {
    const reads: PlanRead[] = [{ key: "k-beta", state: BETA_STATE, issues: [{ number: "x" }, { number: 4, state: "open", body: "no marker", url: "u" }] }];
    const result = buildPlanBoard({ projects: [PROJECTS[1]!], reads, filter: { kind: "all" } });
    expect(result.columns.map((column) => column.count)).toEqual([2, 0, 0, 0, 0]);
  });
});
