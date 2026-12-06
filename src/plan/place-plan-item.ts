// Where a roadmap item stands on the board (PL-1): one column per item, derived from its status, whether its project
// has an open promotion issue for it (or its whole roadmap), and whether the owner picked it to come next (PL-2). The
// owner moves cards only between Backlog and Next; the other columns follow the projects. A done item leaves the board:
// planning looks only at what still waits or runs.
import { parseStatus } from "../roadmap/parse-roadmap.ts";

export const PLAN_COLUMNS = ["backlog", "next", "sent", "in_progress"] as const;
export type PlanColumn = (typeof PLAN_COLUMNS)[number];

export interface PlaceInput {
  /** The roadmap's kind: the active one is already being worked on; a queued one (the later roadmap too) waits. */
  readonly kind: "active" | "queued";
  /** The item's status as the state carries it: a keyword, or the roadmap's text (`blocked (owner: …)`). */
  readonly status: string;
  /** An open promotion issue names this item or its whole roadmap. */
  readonly hasPromotion: boolean;
  /** The owner picked it to come next (PL-2). */
  readonly isPicked: boolean;
}

const HIDDEN_PREFIXES = ["carried", "dropped", "done"];

/** The item's status keyword: `in_progress (implement 1/2)` -> `in_progress`. */
export function getStatusKeyword(status: string): string {
  return parseStatus(status).keyword;
}

/** The column the item sits in; null for an item done, carried elsewhere or dropped, which the board leaves out. */
export function placePlanItem({ kind, status, hasPromotion, isPicked }: PlaceInput): PlanColumn | null {
  const keyword = getStatusKeyword(status);
  if (HIDDEN_PREFIXES.some((prefix) => keyword.startsWith(prefix))) {
    return null;
  }
  if (keyword === "in_progress" || keyword === "ready_to_merge") {
    return "in_progress";
  }
  // Not started yet (ready, proposed, blocked, anything else): sent once its project was asked, else the owner's.
  if (kind === "active" || hasPromotion) {
    return "sent";
  }
  return isPicked ? "next" : "backlog";
}
