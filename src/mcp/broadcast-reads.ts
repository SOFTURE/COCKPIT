// What the broadcast read tools answer (CT-42): the broadcast list and one broadcast's per-project state, from the
// same views the broadcast pages render (no forge call; "done" follows the scan).
import { err, ok, type Result } from "@softure-ai/core";
import type { BroadcastView, SendView } from "../broadcast/build-broadcast-view.ts";
import { getFailureText, type FailureCopy } from "../broadcast/failure-text.ts";
import type { IssueWake } from "../routines/wake-view.ts";

export type BroadcastLookupError = "mcp.broadcast_unknown";

export const BROADCAST_LIST_DEFAULT_LIMIT = 20;
export const BROADCAST_LIST_MAX_LIMIT = 100;

/** One broadcast's identity: who ordered it, how, when, and how many of its sends (and of a workflow's runs) are in each state. */
function toBroadcastSummary(view: BroadcastView) {
  return {
    id: view.id,
    title: view.title,
    kind: view.kind,
    workflow: view.workflow,
    origin: view.origin,
    originClient: view.originClient,
    sentBy: view.sentByName,
    sentAt: view.createdAt.toISOString(),
    counts: view.counts,
    runCounts: view.runCounts,
  };
}

function toFiresAnswer(wake: IssueWake | null) {
  return (wake?.fires ?? []).map((fire) => ({
    routine: fire.routineName,
    status: fire.status,
    httpStatus: fire.httpStatus,
    reason: fire.reason,
    at: fire.at.toISOString(),
    nextAttemptAt: fire.nextAttemptAt?.toISOString() ?? null,
  }));
}

function toSendAnswer(send: SendView, kind: BroadcastView["kind"], copy: FailureCopy) {
  return {
    project: send.fullName,
    watched: send.isWatched,
    state: send.state,
    issue: send.issueNumber === null ? null : { number: send.issueNumber, url: send.issueUrl },
    failure: send.failure === null ? null : { code: send.failure, text: getFailureText(copy, send, kind), token: send.failureToken, httpStatus: send.failureStatus },
    // What the dispatch started: a send that reached the project says nothing yet about how its run ended.
    dispatch: send.dispatch === null ? null : { ref: send.dispatch.ref, at: send.dispatch.at.toISOString(), run: send.dispatch.run },
    failedAt: send.failedAt?.toISOString() ?? null,
    routineFires: toFiresAnswer(send.wake),
    canRetryFire: send.isWatched && (send.wake?.canRetry ?? false),
  };
}

/** The broadcasts newest first, at most `limit` of them; `total` counts them all. */
export function toBroadcastListAnswer(views: readonly BroadcastView[], limit: number = BROADCAST_LIST_DEFAULT_LIMIT) {
  return { total: views.length, broadcasts: views.slice(0, limit).map(toBroadcastSummary) };
}

/** One broadcast as its detail page shows it: its text and each project's send, with the routine fires. */
export function toBroadcastAnswer(view: BroadcastView, copy: FailureCopy) {
  return { ...toBroadcastSummary(view), body: view.body, sends: view.sends.map((send) => toSendAnswer(send, view.kind, copy)) };
}

/** One project's send as `get_broadcast` answers it, with its broadcast's id (CT-43); unknown when either is gone. */
export function findSendAnswer(
  view: BroadcastView | null,
  repositoryKey: string,
  copy: FailureCopy,
): Result<{ broadcastId: string } & ReturnType<typeof toSendAnswer>, BroadcastLookupError> {
  const send = view?.sends.find((candidate) => candidate.key === repositoryKey);
  return view === null || send === undefined ? err("mcp.broadcast_unknown") : ok({ broadcastId: view.id, ...toSendAnswer(send, view.kind, copy) });
}

/** The broadcast's answer, or `mcp.broadcast_unknown` when no broadcast has that id. */
export function findBroadcastAnswer(
  view: BroadcastView | null,
  copy: FailureCopy,
): Result<ReturnType<typeof toBroadcastAnswer>, BroadcastLookupError> {
  return view === null ? err("mcp.broadcast_unknown") : ok(toBroadcastAnswer(view, copy));
}
