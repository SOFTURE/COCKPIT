// What the broadcast pages show (CV-1): each project's send as sending, sent (issue link), done (the issue is closed in
// the scan's stored cockpit issues) or failed (its reason), with the routine fires of each project's issue (CT-10).
// No forge call: "done" follows the scan. A workflow broadcast's sends end dispatched (WD-1), each with the run it
// started as the scan last read it (WD-3), counted per broadcast as passed, running and failed.
import { z } from "zod";
import type { BroadcastKind, BroadcastOrigin, BroadcastWorkflow, StoredBroadcast, StoredSend } from "../../modules/projects/broadcasts.ts";
import type { StoredFire } from "../../modules/projects/routines.ts";
import { toRunResult } from "../forge/runs.ts";
import { getIssueWake, type IssueWake } from "../routines/wake-view.ts";
import { SEND_FAILURES, type SendFailure } from "./send-broadcast.ts";

export type SendState = "sending" | "sent" | "dispatched" | "done" | "failed";

/**
 * The run a dispatch started (WD-3): still `looking` for it, `queued`, `running`, its conclusion once completed, or
 * `missing` when the scan found none 30 minutes after the dispatch.
 */
export type DispatchRunState = "looking" | "queued" | "running" | "passed" | "failed" | "cancelled" | "missing";

export interface DispatchRunView {
  readonly state: DispatchRunState;
  /** The run on the forge; null until it is known. */
  readonly url: string | null;
}

/** A workflow broadcast's runs (WD-3): a failed dispatch and a missing run count as failed, a send still on its way as running. */
export interface RunCounts {
  readonly passed: number;
  readonly running: number;
  readonly failed: number;
  readonly cancelled: number;
}

export interface SendView {
  readonly key: string;
  readonly fullName: string;
  /** Whether COCKPIT watches the project now; a project that left the list takes no Retry. */
  readonly isWatched: boolean;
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
  /** A dispatched send's ref and time (WD-1), and the run it started (WD-3). */
  readonly dispatch: { readonly ref: string; readonly at: Date; readonly run: DispatchRunView } | null;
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
  /** The member who sent it (a user id): who besides an admin may delete it. */
  readonly sentBy: string;
  readonly sentByName: string | null;
  /** How it was ordered (CT-40), shown next to the sender. */
  readonly origin: BroadcastOrigin;
  readonly originClient: string | null;
  readonly createdAt: Date;
  readonly sends: readonly SendView[];
  readonly counts: Readonly<Record<SendState, number>>;
  /** The runs of a workflow broadcast (WD-3); null for an issue broadcast. */
  readonly runCounts: RunCounts | null;
}

/** One watched project with the scan's stored issues, as far as this page needs them; null before its first scan. */
export interface ProjectIssues {
  readonly key: string;
  readonly issues: unknown;
}

/** Every watched project with its stored issues: the list decides what is watched, since a new project has no read yet. */
export function toWatchedIssues(repositories: readonly { readonly key: string }[], reads: readonly ProjectIssues[]): ProjectIssues[] {
  const issuesByKey = new Map(reads.map((read) => [read.key, read.issues]));
  return repositories.map(({ key }) => ({ key, issues: issuesByKey.get(key) ?? null }));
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

function toDispatchRun(send: StoredSend): DispatchRunView {
  let state: DispatchRunState;
  switch (send.runStatus) {
    case "missing":
      state = "missing";
      break;
    case "completed":
      state = toRunResult(true, send.runConclusion);
      break;
    case "running":
      state = "running";
      break;
    case "queued":
      state = "queued";
      break;
    case null:
      // The dispatch's answer named the run, which the forge has just created; the scan has not read it yet.
      state = send.runId === null ? "looking" : "queued";
  }
  return { state, url: send.runUrl };
}

function countRuns(sends: readonly SendView[]): RunCounts {
  const counts = { passed: 0, running: 0, failed: 0, cancelled: 0 };
  for (const send of sends) {
    const state = send.dispatch?.run.state ?? (send.state === "failed" ? "failed" : "running");
    if (state === "passed" || state === "cancelled") {
      counts[state] += 1;
    } else if (state === "failed" || state === "missing") {
      counts.failed += 1;
    } else {
      counts.running += 1;
    }
  }
  return counts;
}

function toSendView(send: StoredSend, closed: ReadonlySet<number> | undefined, fires: readonly StoredFire[]): SendView {
  let state: SendState;
  if (send.status === "sent") {
    state = send.issueNumber !== null && closed?.has(send.issueNumber) === true ? "done" : "sent";
  } else if (send.status === "dispatched") {
    state = "dispatched";
  } else {
    state = send.status === "failed" ? "failed" : "sending";
  }
  return {
    key: send.repositoryKey,
    fullName: send.fullName,
    isWatched: closed !== undefined,
    state,
    issueNumber: send.issueNumber,
    issueUrl: send.issueUrl,
    failure: send.status === "failed" ? toFailure(send.failure) : null,
    failureToken: send.status === "failed" ? send.failureToken : null,
    failedAt: send.status === "failed" ? send.updatedAt : null,
    failureStatus: send.status === "failed" ? send.failureStatus : null,
    dispatch:
      send.status === "dispatched" && send.dispatchRef !== null
        ? { ref: send.dispatchRef, at: send.dispatchedAt ?? send.updatedAt, run: toDispatchRun(send) }
        : null,
    wake: send.issueNumber === null ? null : getIssueWake(fires, send.repositoryKey, send.issueNumber),
  };
}

/** `projects` holds every watched project: a send whose project is not among them shows as no longer watched. */
export function buildBroadcastView(
  broadcast: StoredBroadcast,
  sends: readonly StoredSend[],
  projects: readonly ProjectIssues[],
  fires: readonly StoredFire[] = [],
): BroadcastView {
  const closedByKey = new Map(projects.map((project) => [project.key, getClosedIssues(project.issues)]));
  const views = sends
    .filter((send) => send.broadcastId === broadcast.id)
    .map((send) => toSendView(send, closedByKey.get(send.repositoryKey), fires));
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
    sentBy: broadcast.sentBy,
    sentByName: broadcast.sentByName,
    origin: broadcast.origin,
    originClient: broadcast.originClient,
    createdAt: broadcast.createdAt,
    sends: views,
    counts,
    runCounts: broadcast.kind === "workflow" ? countRuns(views) : null,
  };
}
