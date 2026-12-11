// Who may retry one project's failed or stuck send of a broadcast. A retry creates the cockpit issue (or dispatches the
// workflow) again, and that is the sender's word: a message broadcast's send is retried by its sender or an admin
// (#319); a workflow run's send only by an admin, since a dispatch can start a release or a deploy (#318).
// The panel's action, the MCP tool and the detail pages' Retry button use this one rule.
import type { BroadcastKind } from "../../modules/projects/broadcasts.ts";

export interface BroadcastRetryActor {
  readonly userId: string;
  readonly isAdmin: boolean;
}

/** Whether the member may retry a send of this broadcast. */
export function canRetryBroadcastSend(
  actor: BroadcastRetryActor,
  broadcast: { readonly kind: BroadcastKind; readonly sentBy: string },
): boolean {
  if (actor.isAdmin) {
    return true;
  }
  return broadcast.kind === "issue" && actor.userId === broadcast.sentBy;
}
