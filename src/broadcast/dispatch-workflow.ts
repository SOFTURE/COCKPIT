// One project's send of a workflow broadcast (WD-1): the send is already held (claimed, or taken over from a failed or
// stale state), so this dispatches the picked workflow on the project's default branch and records the outcome. A
// dispatch is not looked up afterwards as an issue is: a stale send (its request died, so its dispatch may have run)
// is marked `dispatch_unknown` and never dispatched again by itself; the owner's Retry decides. A project gets only the
// inputs its own file declares (WD-2).
import { err, ok, type Clock, type Result } from "@softure-ai/core";
import { createLogger } from "@softure-ai/observability";
import type { Queryable } from "@softure-ai/db";
import { markSendDispatched, markSendFailed, type BroadcastWorkflow } from "../../modules/projects/broadcasts.ts";
import type { ForgeClient, ForgeWriteFailure } from "../forge/client.ts";
import { getWorkflowFile, readWorkflowDefinition } from "../forge/workflows.ts";
import { pickDeclaredInputs } from "./workflow-inputs.ts";
import { toSendFailure, type BroadcastErrorCode, type HeldSend, type Project, type SendFailure, type SendOutcome } from "./send-broadcast.ts";

const logger = createLogger("broadcast");

/** The HTTP status the forge answers when it reads a dispatch and turns it down (inputs, no `workflow_dispatch`). */
const REJECTED_STATUS = 422;

export interface DispatchHeldSendInput {
  readonly db: Queryable;
  readonly client: ForgeClient;
  readonly clock: Clock;
  readonly broadcastId: string;
  readonly workflow: BroadcastWorkflow;
  readonly project: Project;
  readonly held: HeldSend;
}

/** Why a dispatch failed: a 422 is the workflow's, no answer at all may have run, the rest as an issue send's. */
export function toDispatchFailure(failure: ForgeWriteFailure): SendFailure {
  if (failure.httpStatus === REJECTED_STATUS) {
    return "workflow_rejected";
  }
  if ((failure.kind === "unavailable" && failure.httpStatus === null) || failure.kind === "invalid_answer") {
    // No answer, or a success answer COCKPIT cannot read: the forge may have started the run.
    return "dispatch_unknown";
  }
  return toSendFailure(failure);
}

export async function dispatchHeldSend(input: DispatchHeldSendInput): Promise<Result<SendOutcome, BroadcastErrorCode>> {
  const { db, client, clock, broadcastId, workflow, project, held } = input;
  const fields = { broadcast: broadcastId, repository: project.fullName, workflow: workflow.path };
  const recordFailed = async (failure: SendFailure, answer?: ForgeWriteFailure): Promise<Result<SendOutcome, BroadcastErrorCode>> => {
    const token = answer !== undefined && (answer.kind === "refused" || answer.kind === "unauthorized") ? (answer.token ?? null) : null;
    const status = answer?.httpStatus ?? null;
    logger.warn("workflow dispatch failed in the project", { ...fields, reason: failure, status: status ?? undefined, token: token ?? undefined });
    const recorded = await markSendFailed(db, held.id, { failure, token, status, at: clock.now() });
    return recorded.ok ? ok("failed") : err("broadcast.storage_failed");
  };

  if (held.previous?.status === "creating") {
    // The request that held this send died after claiming it: its dispatch may have reached the forge.
    return recordFailed("dispatch_unknown");
  }
  const [owner = "", name = ""] = project.fullName.split("/");
  let ref = project.defaultBranch;
  if (ref === null) {
    const repository = await client.getRepository(owner, name);
    if (!repository.ok) {
      return recordFailed(toSendFailure(repository), { ...repository, httpStatus: null });
    }
    ref = repository.value.default_branch;
  }
  // Only the inputs this project's file declares (WD-2); a file COCKPIT cannot read gets them all and the forge decides.
  const definition = await readWorkflowDefinition(client, owner, name, workflow.path);
  const inputs = pickDeclaredInputs(definition.ok ? definition.value : null, workflow.inputs);
  const dispatched = await client.dispatchWorkflow(owner, name, { workflowFile: getWorkflowFile(workflow.path), ref, inputs });
  if (!dispatched.ok) {
    return recordFailed(toDispatchFailure(dispatched), dispatched);
  }
  const recorded = await markSendDispatched(db, held.id, { ref, runId: dispatched.value.runId, runUrl: dispatched.value.runUrl, at: clock.now() });
  return recorded.ok ? ok("dispatched") : err("broadcast.storage_failed");
}
