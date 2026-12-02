// PL-1: the board's markup: five columns in order with their counts, Next's empty state, Backlog's groups folded and
// the other columns' open, the column shown below 1280 px, and a card's chips only when set. PL-2: the "Move to…" menu on
// Backlog and Next cards only, and Next as one ordered list whose cards name their project and roadmap. PL-3: "Send to
// work" at the top of Next only, off while Next is empty.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { en } from "../../messages/en.ts";
import type { PlanBoard, PlanCard, PlanRoadmapGroup } from "../../src/plan/build-plan-board.ts";
import { PlanBoardView } from "../../src/plan/plan-board.tsx";
import type { PlanBoardActions } from "../../src/plan/plan-board.tsx";

const ACTIONS: PlanBoardActions = {
  move: () => Promise.resolve({ status: "moved" }),
  reorder: () => Promise.resolve({ status: "moved" }),
  send: () => Promise.resolve({ status: "done", results: [] }),
};

function card(id: string, overrides: Partial<PlanCard> = {}): PlanCard {
  return { id, outcome: `outcome of ${id}`, status: "ready", stage: null, isBlocked: false, blockedReason: null, waitsForDeploy: false, prerequisites: [], issue: null, ...overrides };
}

function group(slug: string, kind: PlanRoadmapGroup["kind"], cards: readonly PlanCard[]): PlanRoadmapGroup {
  return { projectKey: "k", projectName: "example-org/alpha-app", slug, title: `Title ${slug}`, kind, done: 1, total: 4, cards };
}

const BOARD: PlanBoard = {
  columns: [
    { key: "backlog", count: 2, groups: [group("alpha-v2", "queued", [card("AV-1")]), group("later", "later", [card("LT-1", { status: "blocked", isBlocked: true })])] },
    { key: "next", count: 0, groups: [] },
    { key: "sent", count: 1, groups: [group("alpha-v1", "active", [card("AL-4")])] },
    { key: "in_progress", count: 1, groups: [group("alpha-v1", "active", [card("AL-3", { status: "in_progress", stage: "implement 1/2" })])] },
    { key: "done", count: 1, groups: [group("alpha-v1", "active", [card("AL-2", { status: "done_code", waitsForDeploy: true })])] },
  ],
  unreadable: [],
};

function render(current: PlanBoard["columns"][number]["key"] = "backlog", board: PlanBoard = BOARD): string {
  return renderToStaticMarkup(<PlanBoardView board={board} current={current} copy={{ plan: en.plan, statuses: en.roadmapView }} actions={ACTIONS} />);
}

function betaGroup(slug: string, cards: readonly PlanCard[]): PlanRoadmapGroup {
  return { projectKey: "k-beta", projectName: "example-org/beta-app", slug, title: `Title ${slug}`, kind: "queued", done: 0, total: 2, cards };
}

const PICKED: PlanBoard = {
  ...BOARD,
  columns: BOARD.columns.map((column) =>
    column.key === "next"
      ? { key: "next", count: 3, groups: [betaGroup("beta-v2", [card("BE-2")]), group("alpha-v2", "queued", [card("AV-2"), card("AV-3")])] }
      : column,
  ),
};

describe("PlanBoardView", () => {
  const html = render();

  it("renders the five columns in order, each with its count", () => {
    const columns = [...html.matchAll(/data-column="([a-z_]+)" data-column-count="(\d+)"/g)].map((match) => `${match[1] ?? ""}:${match[2] ?? ""}`);
    expect(columns).toEqual(["backlog:2", "next:0", "sent:1", "in_progress:1", "done:1"]);
  });

  it("shows Next's empty state", () => {
    expect(html).toContain(en.plan.nextEmpty);
  });

  it("shows Send to work in Next only, off while Next is empty", () => {
    expect(html.match(/data-send-picks=""/g)).toHaveLength(1);
    const next = html.slice(html.indexOf('data-column="next"'), html.indexOf('data-column="sent"'));
    expect(next).toMatch(/<button[^>]*disabled=""[^>]*data-send-picks=""[^>]*>.*Send to work<\/button>/);
  });

  it("folds Backlog's roadmap groups and opens the others", () => {
    const groups = [...html.matchAll(/data-roadmap-group="[^"]*#([a-z0-9-]+)"[^>]*>\s*(?:<[^>]*>\s*)*?<details([^>]*)>/g)].map((match) => [match[1], /\bopen=""/.test(match[2] ?? "")]);
    expect(groups).toEqual([
      ["alpha-v2", false],
      ["later", false],
      ["alpha-v1", true],
      ["alpha-v1", true],
      ["alpha-v1", true],
    ]);
  });

  it("hides every column but the shown one below 1280 px", () => {
    const hidden = [...render("sent").matchAll(/class="min-w-0( max-xl:hidden)?" data-column="([a-z_]+)"/g)].map((match) => [match[2], match[1] !== undefined]);
    expect(hidden).toEqual([
      ["backlog", true],
      ["next", true],
      ["sent", false],
      ["in_progress", true],
      ["done", true],
    ]);
  });

  it("shows the kind chip of each roadmap group, put off for the later roadmap", () => {
    expect(html).toContain('data-roadmap-kind-chip="later">Put off<');
    expect(html).toContain('data-roadmap-kind-chip="active">Active<');
  });

  it("shows a card's chips only when set", () => {
    expect(html.match(/data-card-chip="stage">implement 1\/2</g)).toHaveLength(1);
    expect(html.match(/data-card-chip="blocked"/g)).toHaveLength(1);
    expect(html.match(/data-card-chip="deploy"/g)).toHaveLength(1);
    expect(html.match(/data-card-chip=/g)).toHaveLength(3);
  });

  it("links each roadmap group to its roadmap page", () => {
    expect(html).toContain('href="/projects/example-org/alpha-app/roadmaps/later"');
  });

  it("gives the Move to menu to Backlog cards and to no card of Sent, In progress or Done", () => {
    expect([...html.matchAll(/aria-label="Move ([A-Z]+-\d+) to…"/g)].map((match) => match[1])).toEqual(["AV-1", "LT-1"]);
  });
});

describe("PlanBoardView, Next with picks", () => {
  const html = render("next", PICKED);

  it("lists the picks in one ordered list, in the owner's order across projects", () => {
    const list = html.slice(html.indexOf("data-next-list"), html.indexOf('data-column="sent"'));
    expect([...list.matchAll(/data-card="([A-Z]+-\d+)"/g)].map((match) => match[1])).toEqual(["BE-2", "AV-2", "AV-3"]);
    expect(html.match(/data-next-list/g)).toHaveLength(1);
    expect(html).toContain('aria-label="Next, in your order"');
  });

  it("names each pick's project and roadmap, gives it a drag handle and the Move to menu", () => {
    expect([...html.matchAll(/data-card-group="">([^<]*)</g)].map((match) => match[1])).toEqual([
      "beta-app · Title beta-v2",
      "alpha-app · Title alpha-v2",
      "alpha-app · Title alpha-v2",
    ]);
    expect([...html.matchAll(/aria-label="Reorder ([A-Z]+-\d+)"/g)].map((match) => match[1])).toEqual(["BE-2", "AV-2", "AV-3"]);
    expect([...html.matchAll(/aria-label="Move ([A-Z]+-\d+) to…"/g)].map((match) => match[1])).toEqual(["AV-1", "LT-1", "BE-2", "AV-2", "AV-3"]);
  });

  it("drops the empty state once Next holds a pick", () => {
    expect(html).not.toContain(en.plan.nextEmpty);
  });

  it("turns Send to work on above the picks", () => {
    const next = html.slice(html.indexOf('data-column="next"'), html.indexOf('data-column="sent"'));
    expect(next).toMatch(/<button(?![^>]*disabled="")[^>]*data-send-picks=""/);
    expect(next.indexOf("data-send-picks")).toBeLessThan(next.indexOf("data-next-list"));
  });
});
