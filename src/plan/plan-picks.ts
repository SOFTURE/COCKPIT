// Which of the owner's picks (PL-2) no longer belong in Next: the item is no longer open, its roadmap is gone, or its
// project was asked (a promotion) or started it. Such a pick is dropped when the board is read. A project whose state
// does not read keeps its picks: a failed scan must not wipe the owner's order.
import { placeProjectItems, planPickKey, type PlanRead } from "./build-plan-board.ts";

export interface PickRef {
  readonly repositoryKey: string;
  readonly roadmapSlug: string;
  readonly itemId: string;
}

export function getPickKey(pick: PickRef): string {
  return planPickKey(pick.repositoryKey, pick.roadmapSlug, pick.itemId);
}

export interface FindStalePicksInput<Pick extends PickRef> {
  /** Every watched project's stored read, whatever the board's filter. */
  readonly reads: readonly PlanRead[];
  /** The picks in the owner's order. */
  readonly picks: readonly Pick[];
}

/** The picks whose item would not sit in Next even picked; picks of a project with no readable state are kept. */
export function findStalePicks<Pick extends PickRef>({ reads, picks }: FindStalePicksInput<Pick>): Pick[] {
  const readsByKey = new Map(reads.map((read) => [read.key, read]));
  const pickKeys = new Set(picks.map(getPickKey));
  const nextKeysByProject = new Map<string, ReadonlySet<string> | null>();
  const getNextKeys = (repositoryKey: string): ReadonlySet<string> | null => {
    if (!nextKeysByProject.has(repositoryKey)) {
      const placed = placeProjectItems(readsByKey.get(repositoryKey), repositoryKey, pickKeys);
      nextKeysByProject.set(
        repositoryKey,
        placed === null
          ? null
          : new Set(placed.flatMap(({ roadmap, items }) => items.filter((entry) => entry.column === "next").map((entry) => planPickKey(repositoryKey, roadmap.slug, entry.item.id)))),
      );
    }
    return nextKeysByProject.get(repositoryKey) ?? null;
  };
  return picks.filter((pick) => {
    const nextKeys = getNextKeys(pick.repositoryKey);
    return nextKeys !== null && !nextKeys.has(getPickKey(pick));
  });
}

/** Whether the item sits in Backlog now, so it may be picked. */
export function isPickable(read: PlanRead | undefined, pick: PickRef): boolean {
  const placed = placeProjectItems(read, pick.repositoryKey, new Set());
  return (placed ?? []).some(({ roadmap, items }) => roadmap.slug === pick.roadmapSlug && items.some((entry) => entry.item.id === pick.itemId && entry.column === "backlog"));
}
