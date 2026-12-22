// BD-1: the board's cards as the theme's Board takes them, and what each drop writes and shows: Backlog → Next picks
// into the place, Next → Backlog puts the card back under its own roadmap, Next → Next reorders, anything else writes
// nothing. A whole Backlog roadmap dropped into Next picks all its cards into the place.
import { describe, expect, it } from "vitest";
import type { PlanBoard, PlanCard, PlanRoadmapGroup } from "../../src/plan/build-plan-board.ts";
import { applyDrop, applyRoadmapDrop, buildBoardLayout, getDropWrite, getLayoutSignature, getRoadmapDropWrite, withColumns } from "../../src/plan/plan-board-layout.ts";

function card(id: string): PlanCard {
  return { id, outcome: null, status: "ready", stage: null, isBlocked: false, blockedReason: null, prerequisites: [], issue: null };
}

function group(projectKey: string, slug: string, ids: readonly string[]): PlanRoadmapGroup {
  return { projectKey, projectName: `example-org/${projectKey}`, slug, title: slug, kind: "queued", done: 0, total: 4, cards: ids.map(card) };
}

const BOARD: PlanBoard = {
  columns: [
    { key: "backlog", count: 3, groups: [group("alpha", "alpha-v2", ["AV-1", "AV-2"]), group("beta", "beta-v2", ["BE-1"])] },
    { key: "next", count: 2, groups: [group("beta", "beta-v2", ["BE-2"]), group("alpha", "alpha-v3", ["AW-1"])] },
    { key: "sent", count: 1, groups: [group("alpha", "alpha-v1", ["AL-4"])] },
    { key: "in_progress", count: 0, groups: [] },
  ],
  unreadable: [],
};

const LAYOUT = buildBoardLayout(BOARD);

function pick(repositoryKey: string, roadmapSlug: string, itemId: string) {
  return { repositoryKey, roadmapSlug, itemId };
}

describe("buildBoardLayout", () => {
  it("gives Backlog and the derived columns one section per roadmap, Next one list, an empty column no section", () => {
    expect(LAYOUT.columns).toEqual([
      { id: "backlog", sections: [{ id: "alpha#alpha-v2", items: ["alpha|alpha-v2|AV-1", "alpha|alpha-v2|AV-2"] }, { id: "beta#beta-v2", items: ["beta|beta-v2|BE-1"] }] },
      { id: "next", items: ["beta|beta-v2|BE-2", "alpha|alpha-v3|AW-1"] },
      { id: "sent", sections: [{ id: "alpha#alpha-v1", items: ["alpha|alpha-v1|AL-4"] }] },
      { id: "in_progress", items: [] },
    ]);
  });

  it("keeps every card and every roadmap group by its key", () => {
    expect(LAYOUT.entries.size).toBe(6);
    expect(LAYOUT.entries.get("alpha|alpha-v3|AW-1")?.card.id).toBe("AW-1");
    expect([...LAYOUT.groups.keys()]).toEqual(["alpha#alpha-v2", "beta#beta-v2", "alpha#alpha-v3", "alpha#alpha-v1"]);
  });

  it("gives an empty Next one empty list", () => {
    const layout = buildBoardLayout({ ...BOARD, columns: BOARD.columns.map((column) => (column.key === "next" ? { ...column, count: 0, groups: [] } : column)) });
    expect(layout.columns[1]).toEqual({ id: "next", items: [] });
  });
});

describe("getDropWrite", () => {
  it("picks a Backlog card into the second place of Next, with Next's whole order", () => {
    const move = { id: "alpha|alpha-v2|AV-2", fromColumn: "backlog", toColumn: "next", fromIndex: 1, toIndex: 1, fromSection: "alpha#alpha-v2" };
    expect(getDropWrite(LAYOUT, move)).toEqual({
      kind: "pick",
      pick: pick("alpha", "alpha-v2", "AV-2"),
      order: [pick("beta", "beta-v2", "BE-2"), pick("alpha", "alpha-v2", "AV-2"), pick("alpha", "alpha-v3", "AW-1")],
    });
  });

  it("picks into the first and the last place", () => {
    const first = getDropWrite(LAYOUT, { id: "beta|beta-v2|BE-1", fromColumn: "backlog", toColumn: "next", fromIndex: 0, toIndex: 0, fromSection: "beta#beta-v2" });
    expect(first.kind === "pick" ? first.order.map((entry) => entry.itemId) : null).toEqual(["BE-1", "BE-2", "AW-1"]);
    const last = getDropWrite(LAYOUT, { id: "beta|beta-v2|BE-1", fromColumn: "backlog", toColumn: "next", fromIndex: 0, toIndex: 2, fromSection: "beta#beta-v2" });
    expect(last.kind === "pick" ? last.order.map((entry) => entry.itemId) : null).toEqual(["BE-2", "AW-1", "BE-1"]);
  });

  it("puts a Next card back, whatever section it was dropped on", () => {
    const move = { id: "alpha|alpha-v3|AW-1", fromColumn: "next", toColumn: "backlog", fromIndex: 1, toIndex: 0, toSection: "beta#beta-v2" };
    expect(getDropWrite(LAYOUT, move)).toEqual({ kind: "unpick", pick: pick("alpha", "alpha-v3", "AW-1") });
  });

  it("reorders Next", () => {
    expect(getDropWrite(LAYOUT, { id: "alpha|alpha-v3|AW-1", fromColumn: "next", toColumn: "next", fromIndex: 1, toIndex: 0 })).toEqual({
      kind: "reorder",
      order: [pick("alpha", "alpha-v3", "AW-1"), pick("beta", "beta-v2", "BE-2")],
    });
  });

  it("writes nothing for a move inside Backlog, into a derived column, or of an unknown card", () => {
    expect(getDropWrite(LAYOUT, { id: "alpha|alpha-v2|AV-1", fromColumn: "backlog", toColumn: "backlog", fromIndex: 0, toIndex: 1, fromSection: "alpha#alpha-v2", toSection: "alpha#alpha-v2" })).toEqual({ kind: "none" });
    expect(getDropWrite(LAYOUT, { id: "alpha|alpha-v2|AV-1", fromColumn: "backlog", toColumn: "beta#beta-v2", fromIndex: 0, toIndex: 0 })).toEqual({ kind: "none" });
    expect(getDropWrite(LAYOUT, { id: "beta|beta-v2|BE-2", fromColumn: "next", toColumn: "sent", fromIndex: 0, toIndex: 0, toSection: "alpha#alpha-v1" })).toEqual({ kind: "none" });
    expect(getDropWrite(LAYOUT, { id: "gone|v1|GN-1", fromColumn: "backlog", toColumn: "next", fromIndex: 0, toIndex: 0 })).toEqual({ kind: "none" });
  });
});

describe("applyDrop", () => {
  it("shows a pick in its place in Next and gone from its Backlog section", () => {
    const after = applyDrop(LAYOUT, { id: "alpha|alpha-v2|AV-2", fromColumn: "backlog", toColumn: "next", fromIndex: 1, toIndex: 1, fromSection: "alpha#alpha-v2" });
    expect(after.columns[0]).toEqual({ id: "backlog", sections: [{ id: "alpha#alpha-v2", items: ["alpha|alpha-v2|AV-1"] }, { id: "beta#beta-v2", items: ["beta|beta-v2|BE-1"] }] });
    expect(after.columns[1]).toEqual({ id: "next", items: ["beta|beta-v2|BE-2", "alpha|alpha-v2|AV-2", "alpha|alpha-v3|AW-1"] });
  });

  it("shows a card put back at the end of its own roadmap's section, not the section it was dropped on", () => {
    const after = applyDrop(LAYOUT, { id: "beta|beta-v2|BE-2", fromColumn: "next", toColumn: "backlog", fromIndex: 0, toIndex: 0, toSection: "alpha#alpha-v2" });
    expect(after.columns[0]).toEqual({ id: "backlog", sections: [{ id: "alpha#alpha-v2", items: ["alpha|alpha-v2|AV-1", "alpha|alpha-v2|AV-2"] }, { id: "beta#beta-v2", items: ["beta|beta-v2|BE-1", "beta|beta-v2|BE-2"] }] });
    expect(after.columns[1]).toEqual({ id: "next", items: ["alpha|alpha-v3|AW-1"] });
  });

  it("opens a new section at Backlog's end for a card whose roadmap has none there, also in an empty Backlog", () => {
    const after = applyDrop(LAYOUT, { id: "alpha|alpha-v3|AW-1", fromColumn: "next", toColumn: "backlog", fromIndex: 1, toIndex: 0, toSection: "beta#beta-v2" });
    const backlog = after.columns[0];
    expect(backlog?.sections?.map((section) => section.id)).toEqual(["alpha#alpha-v2", "beta#beta-v2", "alpha#alpha-v3"]);
    expect(backlog?.sections?.[2]?.items).toEqual(["alpha|alpha-v3|AW-1"]);

    const empty = buildBoardLayout({ ...BOARD, columns: BOARD.columns.map((column) => (column.key === "backlog" ? { ...column, count: 0, groups: [] } : column)) });
    expect(applyDrop(empty, { id: "beta|beta-v2|BE-2", fromColumn: "next", toColumn: "backlog", fromIndex: 0, toIndex: 0 }).columns[0]).toEqual({
      id: "backlog",
      sections: [{ id: "beta#beta-v2", items: ["beta|beta-v2|BE-2"] }],
    });
  });

  it("reorders Next and leaves the layout as it is for a drop that writes nothing", () => {
    expect(applyDrop(LAYOUT, { id: "alpha|alpha-v3|AW-1", fromColumn: "next", toColumn: "next", fromIndex: 1, toIndex: 0 }).columns[1]).toEqual({ id: "next", items: ["alpha|alpha-v3|AW-1", "beta|beta-v2|BE-2"] });
    const inside = { id: "alpha|alpha-v2|AV-1", fromColumn: "backlog", toColumn: "backlog", fromIndex: 0, toIndex: 1, fromSection: "alpha#alpha-v2", toSection: "alpha#alpha-v2" };
    expect(applyDrop(LAYOUT, inside)).toBe(LAYOUT);
  });
});

describe("getRoadmapDropWrite", () => {
  it("picks every card of a Backlog roadmap into the place in Next, in the roadmap's order", () => {
    expect(getRoadmapDropWrite(LAYOUT, { sectionId: "alpha#alpha-v2", toIndex: 1 })).toEqual({
      kind: "pick-roadmap",
      picks: [pick("alpha", "alpha-v2", "AV-1"), pick("alpha", "alpha-v2", "AV-2")],
      order: [pick("beta", "beta-v2", "BE-2"), pick("alpha", "alpha-v2", "AV-1"), pick("alpha", "alpha-v2", "AV-2"), pick("alpha", "alpha-v3", "AW-1")],
    });
  });

  it("lands first, last, and clamps a place outside Next to its ends", () => {
    const ids = (toIndex: number) => {
      const write = getRoadmapDropWrite(LAYOUT, { sectionId: "beta#beta-v2", toIndex });
      return write.kind === "pick-roadmap" ? write.order.map((entry) => entry.itemId) : null;
    };
    expect(ids(0)).toEqual(["BE-1", "BE-2", "AW-1"]);
    expect(ids(2)).toEqual(["BE-2", "AW-1", "BE-1"]);
    expect(ids(-3)).toEqual(["BE-1", "BE-2", "AW-1"]);
    expect(ids(99)).toEqual(["BE-2", "AW-1", "BE-1"]);
  });

  it("writes nothing for a section that is not in Backlog or not known", () => {
    expect(getRoadmapDropWrite(LAYOUT, { sectionId: "alpha#alpha-v1", toIndex: 0 })).toEqual({ kind: "none" });
    expect(getRoadmapDropWrite(LAYOUT, { sectionId: "gone#v1", toIndex: 0 })).toEqual({ kind: "none" });
  });
});

describe("applyRoadmapDrop", () => {
  it("shows the roadmap gone from Backlog and its cards in the place in Next", () => {
    const after = applyRoadmapDrop(LAYOUT, { sectionId: "alpha#alpha-v2", toIndex: 1 });
    expect(after.columns[0]).toEqual({ id: "backlog", sections: [{ id: "beta#beta-v2", items: ["beta|beta-v2|BE-1"] }] });
    expect(after.columns[1]).toEqual({ id: "next", items: ["beta|beta-v2|BE-2", "alpha|alpha-v2|AV-1", "alpha|alpha-v2|AV-2", "alpha|alpha-v3|AW-1"] });
    expect(after.columns[2]).toBe(LAYOUT.columns[2]);
  });

  it("leaves an emptied Backlog one empty list, and the layout as it is for a drop that writes nothing", () => {
    const once = applyRoadmapDrop(LAYOUT, { sectionId: "alpha#alpha-v2", toIndex: 0 });
    expect(applyRoadmapDrop(once, { sectionId: "beta#beta-v2", toIndex: 0 }).columns[0]).toEqual({ id: "backlog", items: [] });
    expect(applyRoadmapDrop(LAYOUT, { sectionId: "alpha#alpha-v1", toIndex: 0 })).toBe(LAYOUT);
  });
});

describe("withColumns", () => {
  it("shows newly read cards and roadmap progress in the order already shown", () => {
    const refreshed: PlanBoard = {
      ...BOARD,
      columns: BOARD.columns.map((column) => ({ ...column, groups: column.groups.map((roadmap) => ({ ...roadmap, done: 3, cards: roadmap.cards.map((entry) => ({ ...entry, stage: "implement 2/2" })) })) })),
    };
    const shown = withColumns(buildBoardLayout(refreshed), LAYOUT.columns);

    expect(shown.columns).toBe(LAYOUT.columns);
    expect(shown.entries.get("alpha|alpha-v1|AL-4")?.card.stage).toBe("implement 2/2");
    expect(shown.groups.get("alpha#alpha-v1")?.done).toBe(3);
  });
});

describe("getLayoutSignature", () => {
  it("changes with the order and stays for the same order", () => {
    expect(getLayoutSignature(buildBoardLayout(BOARD))).toBe(getLayoutSignature(LAYOUT));
    const moved = applyDrop(LAYOUT, { id: "alpha|alpha-v3|AW-1", fromColumn: "next", toColumn: "next", fromIndex: 1, toIndex: 0 });
    expect(getLayoutSignature(moved)).not.toBe(getLayoutSignature(LAYOUT));
  });
});
