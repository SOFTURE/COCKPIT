// PL-1: the board's markup: four columns in order with their counts, Next's empty state, Backlog's groups folded and
// the other columns' open, the column shown below 1280 px, and a card's chips only when set. PL-2, BD-1: the drag handle
// and the "Move to…" menu on Backlog and Next cards only, every roadmap a card, the whole-roadmap handle in Backlog only, Sent and In progress read-only, and Next as one ordered
// list whose cards name their project and roadmap. PL-3: "Send to work" at the top of Next only, off while Next is empty.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { en } from "../../messages/en.ts";
import type { PlanBoard, PlanCard, PlanRoadmapGroup } from "../../src/plan/build-plan-board.ts";
import { PlanBoardView } from "../../src/plan/plan-board.tsx";
import type { PlanBoardActions } from "../../src/plan/plan-board.tsx";

const ACTIONS: PlanBoardActions = {
  move: () => Promise.resolve({ status: "moved" }),
  reorder: () => Promise.resolve({ status: "moved" }),
  pickRoadmap: () => Promise.resolve({ status: "moved" }),
  send: () => Promise.resolve({ status: "done", results: [] }),
};

function card(id: string, overrides: Partial<PlanCard> = {}): PlanCard {
  return { id, outcome: `outcome of ${id}`, status: "ready", stage: null, isBlocked: false, blockedReason: null, prerequisites: [], issue: null, ...overrides };
}

function group(slug: string, kind: PlanRoadmapGroup["kind"], cards: readonly PlanCard[]): PlanRoadmapGroup {
  return { projectKey: "k", projectName: "example-org/alpha-app", slug, title: `Title ${slug}`, kind, done: 1, total: 4, cards };
}

const BOARD: PlanBoard = {
  columns: [
    { key: "backlog", count: 2, groups: [group("alpha-v2", "queued", [card("AV-1")]), group("later", "later", [card("LT-1", { status: "blocked", isBlocked: true })])] },
    { key: "next", count: 0, groups: [] },
    { key: "sent", count: 1, groups: [group("alpha-v1", "active", [card("AL-4", { status: "blocked", isBlocked: true })])] },
    { key: "in_progress", count: 1, groups: [group("alpha-v1", "active", [card("AL-3", { status: "in_progress", stage: "implement 1/2" })])] },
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

function columnHtml(html: string, key: string): string {
  const start = html.indexOf(`data-slot="board-column" data-column="${key}"`);
  const end = html.indexOf('data-slot="board-column" data-column=', start + 1);
  return html.slice(start, end === -1 ? undefined : end);
}

describe("PlanBoardView", () => {
  const html = render();

  it("renders the four columns in order, each with its count", () => {
    const columns = [...html.matchAll(/data-slot="board-column" data-column="([a-z_]+)"/g)].map((match) => {
      const key = match[1] ?? "";
      return `${key}:${/data-slot="board-column-count"[^>]*>(\d+)</.exec(columnHtml(html, key))?.[1] ?? ""}`;
    });
    expect(columns).toEqual(["backlog:2", "next:0", "sent:1", "in_progress:1"]);
  });

  it("shows Next's empty state once, in its header", () => {
    expect(html.match(new RegExp(en.plan.nextEmpty, "g"))).toHaveLength(1);
    expect(columnHtml(html, "next")).toContain(`data-column-empty="">${en.plan.nextEmpty}<`);
  });

  it("shows Send to work in Next only, off while Next is empty", () => {
    expect(html.match(/data-send-picks=""/g)).toHaveLength(1);
    expect(columnHtml(html, "next")).toMatch(/<button[^>]*disabled=""[^>]*data-send-picks=""[^>]*>.*Send to work<\/button>/);
  });

  it("folds Backlog's roadmap sections and opens the others", () => {
    const sections = [...html.matchAll(/data-section="[^"]*#([a-z0-9-]+)"[\s\S]*?aria-expanded="(true|false)"/g)].map((match) => [match[1], match[2] === "true"]);
    expect(sections).toEqual([
      ["alpha-v2", false],
      ["later", false],
      ["alpha-v1", true],
      ["alpha-v1", true],
    ]);
  });

  it("hides every column but the shown one below 1280 px", () => {
    expect(render("sent")).toContain("max-xl:[&amp;&gt;[data-slot=board-column]:not([data-column=sent])]:hidden");
    expect(render("next")).toContain("max-xl:[&amp;&gt;[data-slot=board-column]:not([data-column=next])]:hidden");
  });

  it("makes Sent and In progress read-only and Backlog and Next movable", () => {
    const disabled = [...html.matchAll(/data-slot="board-column" data-column="([a-z_]+)"( data-disabled="")?/g)].map((match) => [match[1], match[2] !== undefined]);
    expect(disabled).toEqual([
      ["backlog", false],
      ["next", false],
      ["sent", true],
      ["in_progress", true],
    ]);
  });

  it("shows the kind chip of each roadmap group, put off for the later roadmap", () => {
    expect(html).toContain('data-roadmap-kind-chip="later">Put off<');
    expect(html).toContain('data-roadmap-kind-chip="active">Active<');
  });

  it("shows a card's chips only when set (folded Backlog cards are not rendered)", () => {
    expect(html.match(/data-card-chip="stage">implement 1\/2</g)).toHaveLength(1);
    expect(html.match(/data-card-chip="blocked"/g)).toHaveLength(1);
    expect(html.match(/data-card-chip=/g)).toHaveLength(2);
  });

  it("links each roadmap group to its roadmap page", () => {
    expect(html).toContain('href="/projects/example-org/alpha-app/roadmaps/later"');
  });

  it("renders the cards of open sections only, keyed by project, roadmap and item", () => {
    expect([...html.matchAll(/data-slot="board-card" data-id="([^"]+)"/g)].map((match) => match[1])).toEqual(["k|alpha-v1|AL-4", "k|alpha-v1|AL-3"]);
  });

  it("gives the drag handle and the Move to menu to no card of Sent or In progress", () => {
    expect(html).not.toContain('aria-label="Drag AL-');
    expect(html).not.toContain('aria-label="Move AL-');
  });

  it("draws every roadmap as a card", () => {
    const sections = [...html.matchAll(/data-slot="board-section" data-section="[^"]+"[^>]*>/g)].map((match) => match[0]);
    expect(sections).toHaveLength(4);
    expect(sections.every((section) => section.includes('data-variant="card"'))).toBe(true);
  });

  it("gives a whole-roadmap handle to Backlog's roadmaps only", () => {
    const handles = [...html.matchAll(/data-slot="board-section-handle"[^>]*aria-label="([^"]+)"|aria-label="([^"]+)"[^>]*data-slot="board-section-handle"/g)].map((match) => match[1] ?? match[2]);
    expect(handles).toEqual(["Drag the whole roadmap alpha-app · Title alpha-v2", "Drag the whole roadmap alpha-app · Title later"]);
    expect(columnHtml(html, "sent")).not.toContain("board-section-handle");
  });
});

describe("PlanBoardView, Next with picks", () => {
  const html = render("next", PICKED);

  it("lists the picks in one ordered list, in the owner's order across projects", () => {
    expect([...columnHtml(html, "next").matchAll(/data-card="([A-Z]+-\d+)"/g)].map((match) => match[1])).toEqual(["BE-2", "AV-2", "AV-3"]);
    expect(columnHtml(html, "next").match(/data-slot="board-column-list"/g)).toHaveLength(1);
  });

  it("names each pick's project and roadmap, gives it a drag handle and the Move to menu", () => {
    expect([...html.matchAll(/data-card-group="">([^<]+)</g)].map((match) => match[1])).toEqual([
      "beta-app · Title beta-v2",
      "alpha-app · Title alpha-v2",
      "alpha-app · Title alpha-v2",
    ]);
    expect([...html.matchAll(/aria-label="Drag ([A-Z]+-\d+)"/g)].map((match) => match[1])).toEqual(["BE-2", "AV-2", "AV-3"]);
    expect([...html.matchAll(/aria-label="Move ([A-Z]+-\d+) to…"/g)].map((match) => match[1])).toEqual(["BE-2", "AV-2", "AV-3"]);
  });

  it("drops the empty state once Next holds a pick", () => {
    expect(html).not.toContain(en.plan.nextEmpty);
  });

  it("turns Send to work on above the picks", () => {
    const next = columnHtml(html, "next");
    expect(next).toMatch(/<button(?![^>]*disabled="")[^>]*data-send-picks=""/);
    expect(next.indexOf("data-send-picks")).toBeLessThan(next.indexOf('data-slot="board-card"'));
  });
});

describe("PlanBoardView, an open Backlog section", () => {
  const html = render("backlog", {
    ...BOARD,
    columns: BOARD.columns.map((column) => (column.key === "sent" ? { ...column, count: 0, groups: [] } : column)),
  });

  it("names the Backlog sections for the fold button by repository and title", () => {
    expect([...html.matchAll(/data-slot="board-section-toggle" aria-label="([^"]+)"/g)].map((match) => match[1])).toEqual(["alpha-app · Title alpha-v2", "alpha-app · Title later", "alpha-app · Title alpha-v1"]);
  });

  it("shows the theme's empty line in an empty derived column", () => {
    expect(columnHtml(html, "sent")).toContain(`data-slot="board-column-empty"`);
  });
});
