// PL-1: the board's markup: five columns in order with their counts, Next's empty state, Backlog's groups folded and
// the other columns' open, the column shown below 1280 px, and a card's chips only when set.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { en } from "../../messages/en.ts";
import type { PlanBoard, PlanCard, PlanRoadmapGroup } from "../../src/plan/build-plan-board.ts";
import { PlanBoardView } from "../../src/plan/plan-board.tsx";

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

function render(current: PlanBoard["columns"][number]["key"] = "backlog"): string {
  return renderToStaticMarkup(<PlanBoardView board={BOARD} current={current} copy={{ plan: en.plan, statuses: en.roadmapView }} />);
}

describe("PlanBoardView", () => {
  const html = render();

  it("renders the five columns in order, each with its count", () => {
    const columns = [...html.matchAll(/data-column="([a-z_]+)" data-column-count="(\d+)"/g)].map((match) => `${match[1] ?? ""}:${match[2] ?? ""}`);
    expect(columns).toEqual(["backlog:2", "next:0", "sent:1", "in_progress:1", "done:1"]);
  });

  it("shows Next's empty state", () => {
    expect(html).toContain(en.plan.nextEmpty);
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
});
