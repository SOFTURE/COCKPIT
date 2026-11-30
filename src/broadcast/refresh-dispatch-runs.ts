// The runs the workflow broadcasts started in one project (WD-3), refreshed by the scan. Each dispatched send at most
// 7 days old whose run is not finished is read once per scan: by its run id when the dispatch's answer named it (or an
// earlier scan found it), else by matching the workflow's `workflow_dispatch` runs on the dispatched ref: the earliest
// run created at or after the dispatch (less a small clock skew) that no other send of the project holds, sends taken
// in dispatch order. A send whose run is still not found by a search 30 minutes after its dispatch is marked missing.
// A failed read is left for the next scan; a rate limit pauses the scan like every other read.
import { ok, type Clock, type Result } from "@softure-ai/core";
import { createLogger } from "@softure-ai/observability";
import type { Queryable } from "@softure-ai/db";
import {
  findRecentDispatches,
  recordDispatchRun,
  recordDispatchRunMissing,
  type DispatchRunStatus,
  type RecentDispatch,
} from "../../modules/projects/broadcasts.ts";
import type { ForgeClient, ForgeRead } from "../forge/client.ts";
import { getDispatchRuns, getRun, type DispatchedRun } from "../forge/runs.ts";
import { getWorkflowFile } from "../forge/workflows.ts";

/** Dispatches older than this are no longer read. */
export const DISPATCH_WATCH_MS = 7 * 24 * 60 * 60 * 1000;
/** A dispatch whose run is not found this long after it shows "No run found" and is not searched again. */
export const RUN_SEARCH_MS = 30 * 60 * 1000;
/** Runs created this long before the stored dispatch time still count: the forge's clock and COCKPIT's differ. */
export const CLOCK_SKEW_MS = 60 * 1000;

const DISPATCH_EVENT = "workflow_dispatch";
const DEFAULT_RETRY_SECONDS = 60;

const logger = createLogger("broadcast");

export type RefreshOutcome = { readonly kind: "done"; readonly read: number } | { readonly kind: "rate_limited"; readonly seconds: number };

export interface RefreshDispatchRunsInput {
  readonly db: Queryable;
  readonly client: ForgeClient;
  readonly clock: Clock;
  readonly repositoryKey: string;
  readonly owner: string;
  readonly name: string;
}

/** The run's state as a send keeps it: the forge's waiting states all read as queued. */
export function toDispatchRunStatus(run: DispatchedRun): Exclude<DispatchRunStatus, "missing"> {
  if (run.isCompleted) {
    return "completed";
  }
  return run.status === "in_progress" ? "running" : "queued";
}

function isSameWorkflow(run: DispatchedRun, workflowPath: string): boolean {
  // The runs come from the workflow's own list; a path, when the forge gives one, must still name that file.
  const runFile = getWorkflowFile(run.path.split("@")[0] ?? "");
  return run.path === "" || runFile.toLowerCase() === getWorkflowFile(workflowPath).toLowerCase();
}

/** The run a dispatch started among the listed runs: the earliest after it that no other send holds; null if none. */
export function matchDispatchRun(runs: readonly DispatchedRun[], dispatch: RecentDispatch, taken: ReadonlySet<number>): DispatchedRun | null {
  const earliest = dispatch.dispatchedAt.getTime() - CLOCK_SKEW_MS;
  const candidates = runs.filter((run) => {
    const created = Date.parse(run.createdAt);
    return (
      run.id !== null &&
      !taken.has(run.id) &&
      run.event === DISPATCH_EVENT &&
      isSameWorkflow(run, dispatch.workflowPath) &&
      Number.isFinite(created) &&
      created >= earliest
    );
  });
  return [...candidates].sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt))[0] ?? null;
}

type ReadRun = { readonly kind: "run"; readonly run: DispatchedRun | null } | { readonly kind: "skipped" } | { readonly kind: "rate_limited"; readonly seconds: number };

function toReadRun<T>(answer: ForgeRead<T>, fields: Record<string, string | number>): Exclude<ReadRun, { kind: "run" }> | null {
  if (answer.ok) {
    return null;
  }
  if (answer.kind === "rate_limited") {
    return { kind: "rate_limited", seconds: answer.retryAfterSeconds ?? DEFAULT_RETRY_SECONDS };
  }
  logger.debug("dispatch run not read, left for the next scan", { ...fields, reason: answer.kind });
  return { kind: "skipped" };
}

async function readDispatchRun(input: RefreshDispatchRunsInput, dispatch: RecentDispatch, taken: ReadonlySet<number>): Promise<ReadRun> {
  const fields = { repository: `${input.owner}/${input.name}`, send: dispatch.id };
  if (dispatch.runId !== null) {
    const answer = await getRun(input.client, input.owner, input.name, dispatch.runId);
    return toReadRun(answer, fields) ?? { kind: "run", run: answer.ok ? answer.value : null };
  }
  const answer = await getDispatchRuns(input.client, {
    owner: input.owner,
    name: input.name,
    workflowFile: getWorkflowFile(dispatch.workflowPath),
    ref: dispatch.ref,
    since: new Date(dispatch.dispatchedAt.getTime() - CLOCK_SKEW_MS),
  });
  return toReadRun(answer, fields) ?? { kind: "run", run: answer.ok ? matchDispatchRun(answer.value, dispatch, taken) : null };
}

function isOpen(dispatch: RecentDispatch): boolean {
  return dispatch.runStatus !== "completed" && dispatch.runStatus !== "missing";
}

export async function refreshDispatchRuns(input: RefreshDispatchRunsInput): Promise<Result<RefreshOutcome>> {
  const now = input.clock.now();
  const dispatches = await findRecentDispatches(input.db, input.repositoryKey, new Date(now.getTime() - DISPATCH_WATCH_MS));
  if (!dispatches.ok) {
    return dispatches;
  }
  const taken = new Set(dispatches.value.flatMap((dispatch) => (dispatch.runId === null ? [] : [dispatch.runId])));
  let read = 0;
  for (const dispatch of dispatches.value.filter(isOpen)) {
    const found = await readDispatchRun(input, dispatch, taken);
    if (found.kind === "rate_limited") {
      return ok({ kind: "rate_limited", seconds: found.seconds });
    }
    if (found.kind === "skipped") {
      continue;
    }
    read += 1;
    const at = input.clock.now();
    let recorded: Result<undefined>;
    if (found.run !== null) {
      const runId = dispatch.runId ?? found.run.id ?? 0;
      taken.add(runId);
      recorded = await recordDispatchRun(input.db, dispatch.id, {
        runId,
        runUrl: found.run.url,
        status: toDispatchRunStatus(found.run),
        conclusion: found.run.isCompleted ? found.run.conclusion : null,
        at,
      });
    } else if (dispatch.runId === null && at.getTime() - dispatch.dispatchedAt.getTime() >= RUN_SEARCH_MS) {
      recorded = await recordDispatchRunMissing(input.db, dispatch.id, at);
    } else {
      continue;
    }
    if (!recorded.ok) {
      return recorded;
    }
  }
  return ok({ kind: "done", read });
}
