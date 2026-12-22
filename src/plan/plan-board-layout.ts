// The board's cards as the theme's `Board` takes them (BD-1): every card by its pick key (item IDs repeat across
// projects), Backlog and the derived columns as one section per roadmap group, Next as one list in the owner's order.
// A drop becomes at most one write: a pick into a place in Next, a move back to Backlog, or a new order of Next. A
// whole Backlog roadmap dropped into Next picks all its cards into that place (`getRoadmapDropWrite`). The board shows
// a drop at once with `applyDrop` / `applyRoadmapDrop`; the stored state comes back with the page's re-render.
import { applyBoardColumnsMove, type BoardMove } from "@softure-ai/theme-notion";
import type { PlanBoard, PlanCard, PlanRoadmapGroup } from "./build-plan-board.ts";
import type { PlanColumn } from "./place-plan-item.ts";
import { getPickKey, toPick, type PickRef } from "./plan-picks.ts";

export interface PlanBoardEntry {
  readonly card: PlanCard;
  readonly group: PlanRoadmapGroup;
}

export interface PlanLayoutSection {
  /** The roadmap group's key: `projectKey#slug`. */
  readonly id: string;
  readonly items: readonly string[];
}

/** A column with its cards' keys (Next, or a column with no group), or with one section per roadmap group. */
export type PlanLayoutColumn =
  | { readonly id: PlanColumn; readonly items: readonly string[]; readonly sections?: never }
  | { readonly id: PlanColumn; readonly sections: readonly PlanLayoutSection[]; readonly items?: never };

export interface PlanBoardLayout {
  readonly columns: readonly PlanLayoutColumn[];
  /** Every card on the board by its key. */
  readonly entries: ReadonlyMap<string, PlanBoardEntry>;
  /** Every roadmap group by its key, for a section's header. */
  readonly groups: ReadonlyMap<string, PlanRoadmapGroup>;
}

/** What a drop writes. */
export type PlanDropWrite =
  | { readonly kind: "pick"; readonly pick: PickRef; readonly order: readonly PickRef[] }
  | { readonly kind: "unpick"; readonly pick: PickRef }
  | { readonly kind: "reorder"; readonly order: readonly PickRef[] }
  | { readonly kind: "none" };

/** The columns whose cards the owner moves; the others follow the projects. */
export const MOVABLE_COLUMNS: ReadonlySet<PlanColumn> = new Set(["backlog", "next"]);

export function getGroupKey(group: Pick<PlanRoadmapGroup, "projectKey" | "slug">): string {
  return `${group.projectKey}#${group.slug}`;
}

export function getCardKey(entry: PlanBoardEntry): string {
  return getPickKey(toPick(entry.group, entry.card));
}

export function buildBoardLayout(board: PlanBoard): PlanBoardLayout {
  const entries = new Map<string, PlanBoardEntry>();
  const groups = new Map<string, PlanRoadmapGroup>();
  const columns = board.columns.map((column): PlanLayoutColumn => {
    const sections = column.groups.map((group): PlanLayoutSection => {
      groups.set(getGroupKey(group), group);
      const items = group.cards.map((card) => {
        const entry = { card, group };
        const key = getCardKey(entry);
        entries.set(key, entry);
        return key;
      });
      return { id: getGroupKey(group), items };
    });
    if (column.key === "next" || sections.length === 0) {
      return { id: column.key, items: sections.flatMap((section) => section.items) };
    }
    return { id: column.key, sections };
  });
  return { columns, entries, groups };
}

function getColumn(layout: PlanBoardLayout, id: PlanColumn): PlanLayoutColumn | undefined {
  return layout.columns.find((column) => column.id === id);
}

function toPicks(layout: PlanBoardLayout, keys: readonly string[]): PickRef[] {
  return keys.flatMap((key) => {
    const entry = layout.entries.get(key);
    return entry === undefined ? [] : [toPick(entry.group, entry.card)];
  });
}

/** Next's keys after the move, as the board shows them. */
function getNextAfter(layout: PlanBoardLayout, move: BoardMove): readonly string[] {
  const moved = applyBoardColumnsMove(layout.columns, move);
  return moved.find((column) => column.id === "next")?.items ?? [];
}

/** The write a drop makes: Backlog → Next picks into the place, Next → Backlog puts back, Next → Next reorders. */
export function getDropWrite(layout: PlanBoardLayout, move: BoardMove): PlanDropWrite {
  const entry = layout.entries.get(move.id);
  if (entry === undefined) {
    return { kind: "none" };
  }
  const pick = toPick(entry.group, entry.card);
  if (move.fromColumn === "backlog" && move.toColumn === "next") {
    return { kind: "pick", pick, order: toPicks(layout, getNextAfter(layout, move)) };
  }
  if (move.fromColumn === "next" && move.toColumn === "backlog") {
    return { kind: "unpick", pick };
  }
  if (move.fromColumn === "next" && move.toColumn === "next") {
    return { kind: "reorder", order: toPicks(layout, getNextAfter(layout, move)) };
  }
  return { kind: "none" };
}

/** Puts a card back in Backlog under its own roadmap, wherever it was dropped: its section's end, or a new section. */
function putBack(layout: PlanBoardLayout, key: string, groupKey: string): PlanLayoutColumn[] {
  return layout.columns.map((column): PlanLayoutColumn => {
    if (column.id === "next") {
      return { id: column.id, items: (column.items ?? []).filter((item) => item !== key) };
    }
    if (column.id !== "backlog") {
      return column;
    }
    const sections = column.sections ?? [];
    const own = sections.some((section) => section.id === groupKey);
    return {
      id: column.id,
      sections: own
        ? sections.map((section) => (section.id === groupKey ? { id: section.id, items: [...section.items, key] } : section))
        : [...sections, { id: groupKey, items: [key] }],
    };
  });
}

/** The layout the board shows right after a drop, before the stored state comes back. */
export function applyDrop(layout: PlanBoardLayout, move: BoardMove): PlanBoardLayout {
  const write = getDropWrite(layout, move);
  const entry = layout.entries.get(move.id);
  if (write.kind === "none" || entry === undefined) {
    return layout;
  }
  if (write.kind === "unpick") {
    if (getColumn(layout, "backlog") === undefined) {
      return layout;
    }
    return { ...layout, columns: putBack(layout, move.id, getGroupKey(entry.group)) };
  }
  return { ...layout, columns: applyBoardColumnsMove(layout.columns, move) };
}

/** A whole roadmap section of Backlog dropped into Next, at a place among Next's cards. */
export interface PlanRoadmapDrop {
  /** The section's key: `projectKey#slug`. */
  readonly sectionId: string;
  readonly toIndex: number;
}

/** What a roadmap drop writes: every card of the section, and Next's order once they sit in the place. */
export type PlanRoadmapDropWrite = { readonly kind: "pick-roadmap"; readonly picks: readonly PickRef[]; readonly order: readonly PickRef[] } | { readonly kind: "none" };

function getBacklogSection(layout: PlanBoardLayout, sectionId: string): PlanLayoutSection | undefined {
  return getColumn(layout, "backlog")?.sections?.find((section) => section.id === sectionId);
}

/** Next's keys with the section's cards inserted at the drop place (clamped to Next's ends). */
function getNextWithSection(layout: PlanBoardLayout, section: PlanLayoutSection, toIndex: number): string[] {
  const next = getColumn(layout, "next")?.items ?? [];
  const place = Math.min(Math.max(toIndex, 0), next.length);
  return [...next.slice(0, place), ...section.items, ...next.slice(place)];
}

export function getRoadmapDropWrite(layout: PlanBoardLayout, drop: PlanRoadmapDrop): PlanRoadmapDropWrite {
  const section = getBacklogSection(layout, drop.sectionId);
  if (section === undefined || section.items.length === 0 || getColumn(layout, "next") === undefined) {
    return { kind: "none" };
  }
  return { kind: "pick-roadmap", picks: toPicks(layout, section.items), order: toPicks(layout, getNextWithSection(layout, section, drop.toIndex)) };
}

/** The layout right after a roadmap drop: the section leaves Backlog, its cards sit in Next at the place. */
export function applyRoadmapDrop(layout: PlanBoardLayout, drop: PlanRoadmapDrop): PlanBoardLayout {
  const section = getBacklogSection(layout, drop.sectionId);
  if (getRoadmapDropWrite(layout, drop).kind === "none" || section === undefined) {
    return layout;
  }
  const next = getNextWithSection(layout, section, drop.toIndex);
  return {
    ...layout,
    columns: layout.columns.map((column): PlanLayoutColumn => {
      if (column.id === "next") {
        return { id: column.id, items: next };
      }
      if (column.id === "backlog" && column.sections !== undefined) {
        const sections = column.sections.filter((entry) => entry.id !== drop.sectionId);
        return sections.length === 0 ? { id: column.id, items: [] } : { id: column.id, sections };
      }
      return column;
    }),
  };
}

/** The stored cards and groups in the shown order; a layout with the same signature holds the same keys. */
export function withColumns(stored: PlanBoardLayout, columns: readonly PlanLayoutColumn[]): PlanBoardLayout {
  return { ...stored, columns };
}

/** One text per layout, so the board resets its shown order when the stored order changes. */
export function getLayoutSignature(layout: PlanBoardLayout): string {
  return layout.columns
    .map((column) => `${column.id}:${column.sections ? column.sections.map((section) => `${section.id}=${section.items.join(",")}`).join(";") : (column.items ?? []).join(",")}`)
    .join("\n");
}
