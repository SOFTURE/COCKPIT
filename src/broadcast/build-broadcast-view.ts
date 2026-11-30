// What the broadcast pages show (CV-1): each project's send as sending, sent (issue link), done (the issue is closed in
// the scan's stored cockpit issues) or failed (its reason), with the routine fires of each project's issue (CT-10).
// No forge call: "done" follows the scan. A workflow broadcast's sends end dispatched (WD-1).
import { z } from "zod";
import type { BroadcastKind, BroadcastOrigin, BroadcastWorkflow, StoredBroadcast, StoredSend } from "../../modules/projects/broadcasts.ts";
import type { StoredFire } from "../../modules/projects/routines.ts";
import { getIssueWake, type IssueWake } from "../routines/wake-view.ts";
import { SEND_FAILURES, type SendFailure } from "./send-broadcast.ts";

export type SendState = "sending" | "sent" | "dispatched" | "done" | "failed";

export interface SendView {
  readonly key: string;
  readonly fullName: string;
  readonly state: SendState;
  readonly issueNumber: number | null;
  readonly issueUrl: string | null;
  readonly failure: SendFailure | null;
  /** The label of the token the forge refused, on a failed send it explains (#85). */
  readonly failureToken: string | null;
  /** When a failed send was last tried, so a retry that fails again shows that it ran. */
  readonly failedAt: Date | null;
  /** The forge's HTTP status of a failed send, when it answered with one. */
  readonly failureStatus: number | null;
  /** A dispatched send's ref and time, and its run when the forge named it (WD-1). */
  readonly dispatch: { readonly ref: string; readonly at: Date; readonly runUrl: string | null } | null;
  /** The routine fires of the project's issue (CT-10); null before the issue exists or when none are recorded. */
  readonly wake: IssueWake | null;
}

export interface BroadcastView {
  readonly id: string;
  readonly title: string;
  readonly kind: BroadcastKind;
  /** The message of an issue broadcast; null for a workflow broadcast. */
  readonly body: string | null;
  /** The dispatched workflow of a workflow broadcast; null for an issue broadcast. */
  readonly workflow: BroadcastWorkflow | null;
  readonly sentByName: string | null;
  /** How it was ordered (CT-40), shown next to the sender. */
  readonly origin: BroadcastOrigin;
  readonly originClient: string | null;
  readonly createdAt: Date;
  readonly sends: readonly SendView[];
  readonly counts: Readonly<Record<SendState, number>>;
}

/** The scan's stored issues of one project, as far as this page needs them. */
export interface ProjectIssues {
  readonly key: string;
  readonly issues: unknown;
}

const storedIssueSchema = z.object({ number: z.number(), state: z.enum(["open", "closed"]) });

function getClosedIssues(issues: unknown): Set<number> {
  const parsed = z.array(z.unknown()).safeParse(issues);
  if (!parsed.success) {
    return new Set();
  }
  return new Set(
    parsed.data.flatMap((value) => {
      const issue = storedIssueSchema.safeParse(value);
      return issue.success && issue.data.state === "closed" ? [issue.data.number] : [];
    }),
  );
}

function toFailure(failure: string | null): SendFailure | null {
  if (failure === null) {
    return null;
  }
  // A reason this version does not know reads as the forge not answering.
  return SEND_FAILURES.find((known) => known === failure) ?? "forge_unavailable";
}

function toSendView(send: StoredSend, closed: ReadonlySet<number>, fires: readonly StoredFire[]): SendView {
  let state: SendState;
  if (send.status === "sent") {
    state = send.issueNumber !== null && closed.has(send.issueNumber) ? "done" : "sent";
  } else if (send.status === "dispatched") {
    state = "dispatched";
  } else {
    state = send.status === "failed" ? "failed" : "sending";
  }
  return {
    key: send.repositoryKey,
    fullName: send.fullName,
    state,
    issueNumber: send.issueNumber,
    issueUrl: send.issueUrl,
    failure: send.status === "failed" ? toFailure(send.failure) : null,
    failureToken: send.status === "failed" ? send.failureToken : null,
    failedAt: send.status === "failed" ? send.updatedAt : null,
    failureStatus: send.status === "failed" ? send.failureStatus : null,
    dispatch: send.status === "dispatched" && send.dispatchRef !== null ? { ref: send.dispatchRef, at: send.updatedAt, runUrl: send.runUrl } : null,
    wake: send.issueNumber === null ? null : getIssueWake(fires, send.repositoryKey, send.issueNumber),
  };
}

export function buildBroadcastView(
  broadcast: StoredBroadcast,
  sends: readonly StoredSend[],
  projects: readonly ProjectIssues[],
  fires: readonly StoredFire[] = [],
): BroadcastView {
  const closedByKey = new Map(projects.map((project) => [project.key, getClosedIssues(project.issues)]));
  const views = sends
    .filter((send) => send.broadcastId === broadcast.id)
    .map((send) => toSendView(send, closedByKey.get(send.repositoryKey) ?? new Set(), fires));
  const counts: Record<SendState, number> = { sending: 0, sent: 0, dispatched: 0, done: 0, failed: 0 };
  for (const view of views) {
    counts[view.state] += 1;
  }
  return {
    id: broadcast.id,
    title: broadcast.title,
    kind: broadcast.kind,
    body: broadcast.kind === "issue" ? broadcast.body : null,
    workflow: broadcast.kind === "workflow" ? broadcast.workflow : null,
    sentByName: broadcast.sentByName,
    origin: broadcast.origin,
    originClient: broadcast.originClient,
    createdAt: broadcast.createdAt,
    sends: views,
    counts,
  };
}
