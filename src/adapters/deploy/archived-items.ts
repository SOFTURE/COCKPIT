// The roadmap items finished since a release: the changes archived since its tag, from the files the compare API
// lists. The workflow moves a merged change to `context/archive/<date>-<change-id>/`, and the patch of its `change.md`
// carries the `roadmap_item` line. A change without one (a fix reported in chat) is no roadmap item.
import type { ComparedFile } from "./read-compare.ts";

const ARCHIVED_CHANGE = /^context\/archive\/[^/]+\/change\.md$/;
const ROADMAP_ITEM_LINE = /^[+ ]roadmap_item:(.*)$/m;
const NO_ITEM: ReadonlySet<string> = new Set(["", "null", "~", "none"]);

export interface ArchivedItems {
  /** Distinct roadmap items. */
  readonly count: number;
  /** An archived change whose `roadmap_item` the forge did not show: there may be one more. */
  readonly hasUnreadable: boolean;
}

function isNewlyArchived(file: ComparedFile): boolean {
  if (!ARCHIVED_CHANGE.test(file.filename)) {
    return false;
  }
  return file.status === "added" || (file.status === "renamed" && !ARCHIVED_CHANGE.test(file.previous_filename ?? ""));
}

/** The item a patch names: an ID, null for "no item", undefined when the patch does not show the line. */
function getRoadmapItem(patch: string | undefined): string | null | undefined {
  const line = ROADMAP_ITEM_LINE.exec(patch ?? "")?.[1];
  if (line === undefined) {
    return undefined;
  }
  const item = line.replace(/\s#.*$/, "").trim().replace(/^(["'])(.*)\1$/, "$2").trim();
  return NO_ITEM.has(item.toLowerCase()) ? null : item;
}

export function getArchivedItems(files: readonly ComparedFile[]): ArchivedItems {
  const items = files.filter(isNewlyArchived).map((file) => getRoadmapItem(file.patch));
  return {
    count: new Set(items.filter((item) => typeof item === "string")).size,
    hasUnreadable: items.includes(undefined),
  };
}
