// What is merged but not released (RF-1), from the comparison of the last release's tag with the main branch and, when
// that does not already rule a package change out, the lockfiles at both. Each fact fails on its own; a rate limit
// stops the scan.
import type { ForgeClient, ForgeRead } from "../../forge/client.ts";
import type { AdapterProject } from "../contract.ts";
import { LOCKFILE, readLockfile, type LockedPackages } from "../packages/read-lockfile.ts";
import { getArchivedItems } from "./archived-items.ts";
import type { Unreleased } from "./freshness-state.ts";
import type { MergedChanges } from "./merged-changes.ts";
import { COMPARE_FILES_LIMIT, isFileUnchanged, type Compare } from "./read-compare.ts";
import { getUnreleasedPackages } from "./unreleased-packages.ts";

export type UnreleasedRead = { readonly ok: true; readonly value: Unreleased } | { readonly ok: false; readonly retryAfterSeconds: number | null };

export interface UnreleasedQuery {
  readonly client: ForgeClient;
  readonly project: AdapterProject;
  readonly tag: string;
  readonly compare: ForgeRead<Compare>;
  /** What the comparison merged; null when it could not be read. */
  readonly merged: (MergedChanges & { readonly isLowerBound: boolean }) | null;
}

function toItems(compare: ForgeRead<Compare>): Unreleased["items"] {
  if (!compare.ok || compare.value.files === undefined) {
    return null;
  }
  const { files } = compare.value;
  const { count, hasUnreadable } = getArchivedItems(files);
  return { count, isLowerBound: hasUnreadable || files.length >= COMPARE_FILES_LIMIT };
}

function toPackages(released: ForgeRead<LockedPackages>, current: ForgeRead<LockedPackages>): Unreleased["packages"] {
  if (released.ok && current.ok) {
    return getUnreleasedPackages(released.value, current.value);
  }
  // No lockfile on either side: the project installs no npm package.
  return !released.ok && !current.ok && released.kind === "not_found" && current.kind === "not_found" ? [] : null;
}

export async function readUnreleased({ client, project, tag, compare, merged }: UnreleasedQuery): Promise<UnreleasedRead> {
  const pullRequests = merged === null ? null : { count: merged.pullRequests, isLowerBound: merged.isLowerBound, hasSecurityFix: merged.hasSecurityFix };
  const items = toItems(compare);
  if (isFileUnchanged(compare, LOCKFILE)) {
    return { ok: true, value: { pullRequests, items, packages: [] } };
  }
  const [released, current] = await Promise.all([readLockfile(client, project, tag), readLockfile(client, project, project.branch)]);
  for (const answer of [released, current]) {
    if (!answer.ok && answer.kind === "rate_limited") {
      return { ok: false, retryAfterSeconds: answer.retryAfterSeconds };
    }
  }
  return { ok: true, value: { pullRequests, items, packages: toPackages(released, current) } };
}
