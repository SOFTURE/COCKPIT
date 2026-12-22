// What waits for a project's next release (RF-3), in the one shape the overview, MCP and the CLI read, and the one
// count every screen says: the merged pull requests plus the bumped packages. Null is "could not be read", never zero.
import type { ReleaseFreshness, UnreleasedPackage } from "./freshness-state.ts";

export interface UnreleasedView {
  /** The merged pull requests, without automation and package updates. */
  readonly prs: number | null;
  /** The forge listed only a part of the pull requests. */
  readonly isLowerBound: boolean;
  /** The roadmap items among them; each is a pull request too, so they are never added to `prs`. */
  readonly items: number | null;
  readonly isItemsLowerBound: boolean;
  readonly packages: readonly UnreleasedPackage[] | null;
  /** Whole days since the last release; null when its time is not known. */
  readonly daysSinceRelease: number | null;
}

export interface ChangeCount {
  readonly count: number;
  readonly isLowerBound: boolean;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function getDaysSince(publishedAt: string | null, now: Date): number | null {
  // An unreadable time gives NaN, a time ahead of the clock a negative age: neither is an age to show.
  const days = publishedAt === null ? Number.NaN : Math.floor((now.getTime() - Date.parse(publishedAt)) / DAY_MS);
  return days >= 0 ? days : null;
}

/** Null when the facts are unknown or the project has no published release. */
export function getUnreleasedView(freshness: ReleaseFreshness | null, now: Date): UnreleasedView | null {
  if (freshness?.release.kind !== "published") {
    return null;
  }
  const { publishedAt, unreleased } = freshness.release;
  const { pullRequests, items, packages } = unreleased;
  return {
    prs: pullRequests?.count ?? null,
    isLowerBound: pullRequests?.isLowerBound ?? false,
    items: items?.count ?? null,
    isItemsLowerBound: items?.isLowerBound ?? false,
    packages,
    daysSinceRelease: getDaysSince(publishedAt, now),
  };
}

/** How many changes wait: the pull requests and the bumped packages; null when nobody can say. */
export function countUnreleasedChanges({ prs, isLowerBound, packages }: Pick<UnreleasedView, "prs" | "isLowerBound" | "packages">): ChangeCount | null {
  if (prs === null || (prs === 0 && packages === null)) {
    return null;
  }
  return { count: prs + (packages?.length ?? 0), isLowerBound: isLowerBound || packages === null };
}
