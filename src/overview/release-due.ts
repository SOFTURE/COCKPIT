// Whether a project's release is worth ordering (RF-2): at least the threshold passed since the last release and
// something is merged but not released. It is information beside the project's status, never a status of its own nor an
// entry to answer. A project that deploys itself on merge, one without a release and one whose facts could not be read
// are never due.
import type { ReleaseFreshness } from "../adapters/deploy/freshness-state.ts";
import { DEFAULT_RELEASE_DUE_DAYS } from "./release-due-days.ts";

/** Why a due release is worth ordering soon, in the order the reasons are listed. */
export const RELEASE_DUE_REASONS = ["security_fixes", "softure_packages"] as const;
export type ReleaseDueReason = (typeof RELEASE_DUE_REASONS)[number];

export interface ReleaseDueResult {
  readonly releaseDue: boolean;
  /** Empty while the release is not due, and for a due one that carries only ordinary changes. */
  readonly releaseDueReasons: readonly ReleaseDueReason[];
}

const NOT_DUE: ReleaseDueResult = { releaseDue: false, releaseDueReasons: [] };
const DAY_MS = 24 * 60 * 60 * 1000;

export function getReleaseDue(freshness: ReleaseFreshness | null, now: Date, thresholdDays: number = DEFAULT_RELEASE_DUE_DAYS): ReleaseDueResult {
  if (freshness === null || freshness.autoDeploy || freshness.release.kind !== "published") {
    return NOT_DUE;
  }
  const { publishedAt, unreleased } = freshness.release;
  const { pullRequests, packages } = unreleased;
  // Without the comparison nobody can say how many changes wait, whatever the packages say.
  if (publishedAt === null || pullRequests === null) {
    return NOT_DUE;
  }
  const hasBumpedPackages = packages !== null && packages.length > 0;
  const hasChanges = pullRequests.count > 0 || hasBumpedPackages;
  // An unreadable time gives NaN, which is never at or over the threshold.
  const isOldEnough = now.getTime() - Date.parse(publishedAt) >= thresholdDays * DAY_MS;
  if (!hasChanges || !isOldEnough) {
    return NOT_DUE;
  }
  const applies: Readonly<Record<ReleaseDueReason, boolean>> = { security_fixes: pullRequests.hasSecurityFix, softure_packages: hasBumpedPackages };
  return { releaseDue: true, releaseDueReasons: RELEASE_DUE_REASONS.filter((reason) => applies[reason]) };
}
