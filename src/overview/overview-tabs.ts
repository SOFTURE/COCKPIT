// The Projects page's tabs (RF-3): every project, and the ones whose release is worth ordering, longest-waiting first.
// Each tab is a link that keeps the shown one in the address (`?view=release`); an unknown view shows every project.
import type { OverviewRow } from "./build-overview.ts";

export type OverviewTabKey = "all" | "release";

export interface OverviewTab {
  readonly key: OverviewTabKey;
  readonly href: string;
  readonly count: number;
}

export interface OverviewTabs {
  readonly tabs: readonly OverviewTab[];
  readonly current: OverviewTabKey;
  /** The shown tab's projects, in the order each group lists them. */
  readonly rows: readonly OverviewRow[];
}

/** The release's publication time; a due project always has a readable one. */
function getReleasedAt(row: OverviewRow): number {
  const release = row.freshness?.release;
  return release?.kind === "published" && release.publishedAt !== null ? Date.parse(release.publishedAt) : Number.MAX_SAFE_INTEGER;
}

export function buildOverviewTabs(rows: readonly OverviewRow[], requested: string | undefined): OverviewTabs {
  const due = rows.filter((row) => row.releaseDue).sort((left, right) => getReleasedAt(left) - getReleasedAt(right) || left.fullName.localeCompare(right.fullName));
  const current: OverviewTabKey = requested === "release" ? "release" : "all";
  return {
    tabs: [
      { key: "all", href: "/projects", count: rows.length },
      { key: "release", href: "/projects?view=release", count: due.length },
    ],
    current,
    rows: current === "release" ? due : rows,
  };
}
