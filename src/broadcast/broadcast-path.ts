// Where one broadcast is shown: a message on Broadcast, a workflow run on Actions (both stay one table, WD-1).
import type { BroadcastKind } from "../../modules/projects/broadcasts.ts";

export const BROADCAST_PAGE = "/broadcast";
export const ACTIONS_PAGE = "/actions";

/** The list page of a broadcast of `kind`. */
export function getBroadcastListPath(kind: BroadcastKind): string {
  return kind === "workflow" ? ACTIONS_PAGE : BROADCAST_PAGE;
}

/** The page of one broadcast of `kind`. */
export function getBroadcastPath(kind: BroadcastKind, id: string): string {
  return `${getBroadcastListPath(kind)}/${encodeURIComponent(id)}`;
}
