"use server";

// The broadcast screen's actions (CV-1): send one broadcast to the picked projects (a message, or a workflow to dispatch,
// WD-1), list the watched projects' workflows for the form, retry one project's send, and delete a broadcast from
// COCKPIT's history. Each checks the signed-in member first.
import { requireUser } from "@softure-ai/auth/next";
import { systemClock } from "@softure-ai/core";
import { createLogger } from "@softure-ai/observability";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { fillMessage, getMessages } from "../../../messages/index.ts";
import config from "../../../softure.config.ts";
import type { BroadcastFormState } from "../../../src/broadcast/broadcast-form-state.ts";
import { MAX_BODY_LENGTH, MAX_TITLE_LENGTH } from "../../../src/broadcast/broadcast-limits.ts";
import { deleteBroadcast } from "../../../modules/projects/broadcasts.ts";
import { retryBroadcastSend, sendBroadcast, type BroadcastErrorCode } from "../../../src/broadcast/send-broadcast.ts";
import { getDatabase } from "../../../src/database.ts";
import { readWorkflowListing } from "../../../src/broadcast/load-workflow-listing.ts";
import type { ProjectWorkflows } from "../../../src/broadcast/workflow-choices.ts";
import {
  checkWorkflowInputs,
  getSubmittedInputs,
  getWorkflowInputFields,
  MAX_WORKFLOW_INPUT_LENGTH,
  MAX_WORKFLOW_INPUTS,
  type WorkflowInputError,
} from "../../../src/broadcast/workflow-inputs.ts";
import { readChosenWorkflow } from "../../../src/broadcast/read-chosen-workflow.ts";
import { isWorkflowPath } from "../../../src/forge/workflows.ts";
import { loadWatchedRepositories } from "../../../src/projects/load-repositories.ts";
import { getForgeClient } from "../../../src/projects/forge-access.ts";
import { getWakeDependencies } from "../../../src/routines/wake-access.ts";
import { getAnswererName } from "../../../src/team/answerer-name.ts";

const broadcastFieldsSchema = z.object({
  broadcastId: z.uuid(),
  // Longer text is refused by the rule with its own message.
  title: z.string().max(MAX_TITLE_LENGTH * 2),
  projects: z.array(z.string().min(1).max(200)).max(500),
});

const broadcastFormSchema = z.discriminatedUnion("kind", [
  broadcastFieldsSchema.extend({ kind: z.literal("issue"), body: z.string().max(MAX_BODY_LENGTH * 2) }),
  broadcastFieldsSchema.extend({
    kind: z.literal("workflow"),
    // An unknown path is refused by the rule with its own message.
    workflow: z.string().max(300),
    // Typed fields (WD-2): checked against the workflow's definitions below.
    inputs: z.record(z.string().max(200), z.string().max(MAX_WORKFLOW_INPUT_LENGTH * 2)).refine((inputs) => Object.keys(inputs).length <= MAX_WORKFLOW_INPUTS * 5),
  }),
]);

const retryFormSchema = z.object({ broadcastId: z.uuid(), repository: z.string().min(1).max(200) });

const deleteFormSchema = z.object({ broadcastId: z.uuid() });

const logger = createLogger("broadcast");

/** The message key of each failure; the dictionary must hold every one, or this does not type-check. */
type BroadcastErrorKey = BroadcastErrorCode extends `broadcast.${infer Key}` ? Key : never;

function getInputsMessage(copy: ReturnType<typeof getMessages>["broadcast"], error: WorkflowInputError): string {
  return error.kind === "too_many" ? copy.inputErrors.too_many : fillMessage(copy.inputErrors[error.kind], { key: error.key });
}

/** Every watched project's active workflows, read from the forge when the form switches to "Run workflow" (WD-1). */
export async function listWorkflowsAction(): Promise<ProjectWorkflows[] | null> {
  const user = await requireUser();
  const client = getForgeClient();
  if (client === null) {
    return null;
  }
  const repositories = await loadWatchedRepositories();
  const listing = await readWorkflowListing(client, repositories);
  logger.info("workflows listed for a broadcast", {
    user_id: user.id,
    projects: listing.length,
    unreadable: listing.filter((project) => project.workflows === null).length,
  });
  return listing;
}

export async function sendBroadcastAction(_previous: BroadcastFormState, formData: FormData): Promise<BroadcastFormState> {
  const user = await requireUser();
  const copy = getMessages(config.locale).broadcast;
  const kind = formData.get("kind") === "workflow" ? "workflow" : "issue";
  const parsed = broadcastFormSchema.safeParse({
    kind,
    broadcastId: formData.get("broadcastId"),
    title: formData.get("title"),
    ...(kind === "workflow" ? { workflow: formData.get("workflow") ?? "", inputs: getSubmittedInputs(formData.entries()) } : { body: formData.get("body") }),
    projects: formData.getAll("project"),
  });
  if (!parsed.success) {
    return { status: "failed", message: copy.errors.invalid_request };
  }
  let content: { kind: "issue"; body: string } | { kind: "workflow"; workflow: { path: string; inputs: Record<string, string> } };
  const client = getForgeClient();
  if (parsed.data.kind === "workflow" && !isWorkflowPath(parsed.data.workflow)) {
    return { status: "failed", message: copy.errors.workflow_invalid };
  }
  if (parsed.data.kind === "workflow" && client !== null) {
    // The same definitions the form showed, read again for the picked projects before anything is dispatched (WD-2).
    const projects = await readChosenWorkflow(client, await loadWatchedRepositories(), new Set(parsed.data.projects), parsed.data.workflow);
    const fields = getWorkflowInputFields(projects, new Set(parsed.data.projects), parsed.data.workflow);
    if (!projects.some((project) => project.workflows?.[0]?.definition?.kind === "dispatchable")) {
      return { status: "failed", message: copy.workflow.notDispatchable };
    }
    const inputs = checkWorkflowInputs(fields, parsed.data.inputs);
    if (!inputs.ok) {
      return { status: "failed", message: getInputsMessage(copy, inputs.error) };
    }
    content = { kind: "workflow", workflow: { path: parsed.data.workflow, inputs: inputs.value } };
  } else if (parsed.data.kind === "workflow") {
    // No forge access: nothing can be read or dispatched; the send refuses it with its own message.
    content = { kind: "workflow", workflow: { path: parsed.data.workflow, inputs: {} } };
  } else {
    content = { kind: "issue", body: parsed.data.body };
  }
  const { db } = await getDatabase();
  const result = await sendBroadcast({
    db,
    client,
    clock: systemClock,
    id: parsed.data.broadcastId,
    title: parsed.data.title,
    ...content,
    repositoryKeys: parsed.data.projects,
    sentBy: user.id,
    sentByName: getAnswererName(user),
    origin: "panel",
    originClient: null,
    wake: await getWakeDependencies(),
  });
  if (!result.ok) {
    logger.warn("broadcast refused", { user_id: user.id, broadcast: parsed.data.broadcastId, code: result.error });
    // Every code starts with `broadcast.` (BroadcastErrorCode).
    const key = result.error.slice("broadcast.".length) as BroadcastErrorKey;
    return { status: "failed", message: copy.errors[key] };
  }
  revalidatePath("/broadcast", "layout");
  redirect(`/broadcast/${result.value.id}`);
}

export async function retryBroadcastSendAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const parsed = retryFormSchema.safeParse({ broadcastId: formData.get("broadcastId"), repository: formData.get("repository") });
  if (!parsed.success) {
    return;
  }
  const { db } = await getDatabase();
  const result = await retryBroadcastSend({
    db,
    client: getForgeClient(),
    clock: systemClock,
    broadcastId: parsed.data.broadcastId,
    repositoryKey: parsed.data.repository,
    wake: await getWakeDependencies(),
  });
  if (!result.ok && result.error === "broadcast.storage_failed") {
    logger.error("broadcast retry failed", { user_id: user.id, broadcast: parsed.data.broadcastId, code: result.error });
    throw new Error(`retryBroadcastSendAction: retrying a broadcast send failed (${result.error})`);
  }
  if (!result.ok) {
    // No forge token, or a broadcast or project the page no longer matches: the send stays as it was.
    logger.warn("broadcast retry refused", {
      user_id: user.id,
      broadcast: parsed.data.broadcastId,
      repository: parsed.data.repository,
      code: result.error,
    });
  }
  // A failed retry keeps its new reason on the send; the page shows it.
  revalidatePath(`/broadcast/${parsed.data.broadcastId}`);
}

/** Removes one broadcast and its sends from COCKPIT; the issues it created in the projects stay. */
export async function deleteBroadcastAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const parsed = deleteFormSchema.safeParse({ broadcastId: formData.get("broadcastId") });
  if (!parsed.success) {
    return;
  }
  const { db } = await getDatabase();
  const result = await deleteBroadcast(db, parsed.data.broadcastId);
  if (!result.ok) {
    logger.error("broadcast delete failed", { user_id: user.id, broadcast: parsed.data.broadcastId, code: result.error });
    throw new Error(`deleteBroadcastAction: deleting broadcast ${parsed.data.broadcastId} failed (${result.error})`);
  }
  logger.info("broadcast deleted", { user_id: user.id, broadcast: parsed.data.broadcastId, deleted: result.value });
  // An id already gone (a second click, another tab) leaves nothing to do; the list refreshes either way.
  revalidatePath("/broadcast", "layout");
}
