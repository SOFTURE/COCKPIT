// Who may delete a broadcast from COCKPIT's history: an admin any broadcast, a teammate only the ones they sent
// (from the panel, over MCP or as the creator of a scheduled task). The server action and the lists use the same rule.
import type { BroadcastDeleteScope } from "../../modules/projects/broadcasts.ts";

export interface BroadcastDeleter {
  readonly userId: string;
  readonly isAdmin: boolean;
}

/** The broadcasts the signed-in member may remove. */
export function getBroadcastDeleteScope(deleter: BroadcastDeleter): BroadcastDeleteScope {
  return deleter.isAdmin ? { kind: "any" } : { kind: "sender", userId: deleter.userId };
}

/** Whether a list shows the delete button on a broadcast; the server action checks the same scope again. */
export function canDeleteBroadcast(deleter: BroadcastDeleter, broadcast: { readonly sentBy: string }): boolean {
  const scope = getBroadcastDeleteScope(deleter);
  return scope.kind === "any" || scope.userId === broadcast.sentBy;
}
