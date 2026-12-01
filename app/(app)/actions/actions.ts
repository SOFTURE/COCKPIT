"use server";

// The Actions screen's actions (WD-1, moved out of Broadcast): list the watched projects' workflows for the form, and
// run one workflow in the picked projects. A run is stored as a broadcast of the kind `workflow`, so Retry and delete
// are Broadcast's own (`app/(app)/broadcast/actions.ts`). Each checks the signed-in member first.
import { requireUser } from "@softure-ai/auth/next";
import { createLogger } from "@softure-ai/observability";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { fillMessage, getMessages } from "../../../messages/index.ts";
import config from "../../../softure.config.ts";
import type { BroadcastFormState } from "../../../src/broadcast/broadcast-form-state.ts";
import { MAX_TITLE_LENGTH } from "../../../src/broadcast/broadcast-limits.ts";
import { ACTIONS_PAGE, getBroadcastPath } from "../../../src/broadcast/broadcast-path.ts";
import { readWorkflowListing } from "../../../src/broadcast/load-workflow-listing.ts";
import { readChosenWorkflow } from "../../../src/broadcast/read-chosen-workflow.ts";
import { sendFromPanel } from "../../../src/broadcast/send-from-panel.ts";
import type { ProjectWorkflows } from "../../../src/broadcast/workflow-choices.ts";
import {
  checkWorkflowInputs,
  getSubmittedInputs,
  getWorkflowInputFields,
  MAX_WORKFLOW_INPUT_LENGTH,
  MAX_WORKFLOW_INPUTS,
  type WorkflowInputError,
} from "../../../src/broadcast/workflow-inputs.ts";
import { isWorkflowPath } from "../../../src/forge/workflows.ts";
import { getForgeClient } from "../../../src/projects/forge-access.ts";
import { loadWatchedRepositories } from "../../../src/projects/load-repositories.ts";

const runFormSchema = z.object({
  broadcastId: z.uuid(),
  // Longer text is refused by the rule with its own message.
  title: z.string().max(MAX_TITLE_LENGTH * 2),
  // An unknown path is refused by the rule with its own message.
  workflow: z.string().max(300),
  // Typed fields (WD-2): checked against the workflow's definitions below.
  inputs: z.record(z.string().max(200), z.string().max(MAX_WORKFLOW_INPUT_LENGTH * 2)).refine((inputs) => Object.keys(inputs).length <= MAX_WORKFLOW_INPUTS * 5),
  projects: z.array(z.string().min(1).max(200)).max(500),
});

const logger = createLogger("actions");

function getInputsMessage(copy: ReturnType<typeof getMessages>["broadcast"], error: WorkflowInputError): string {
  return error.kind === "too_many" ? copy.inputErrors.too_many : fillMessage(copy.inputErrors[error.kind], { key: error.key });
}

/** Every watched project's active workflows, read from the forge when the run form opens (WD-1). */
export async function listWorkflowsAction(): Promise<ProjectWorkflows[] | null> {
  const user = await requireUser();
  const client = getForgeClient();
  if (client === null) {
    return null;
  }
  const repositories = await loadWatchedRepositories();
  const listing = await readWorkflowListing(client, repositories);
  logger.info("workflows listed for a run", {
    user_id: user.id,
    projects: listing.length,
    unreadable: listing.filter((project) => project.workflows === null).length,
  });
  return listing;
}

/** Runs the picked workflow once in each picked project, then opens the run's page. */
export async function runWorkflowAction(_previous: BroadcastFormState, formData: FormData): Promise<BroadcastFormState> {
  const user = await requireUser();
  const copy = getMessages(config.locale).broadcast;
  const parsed = runFormSchema.safeParse({
    broadcastId: formData.get("broadcastId"),
    title: formData.get("title"),
    workflow: formData.get("workflow") ?? "",
    inputs: getSubmittedInputs(formData.entries()),
    projects: formData.getAll("project"),
  });
  if (!parsed.success) {
    return { status: "failed", message: copy.errors.invalid_request };
  }
  if (!isWorkflowPath(parsed.data.workflow)) {
    return { status: "failed", message: copy.errors.workflow_invalid };
  }
  const client = getForgeClient();
  let inputs: Record<string, string> = {};
  if (client !== null) {
    // The same definitions the form showed, read again for the picked projects before anything is dispatched (WD-2).
    const picked = new Set(parsed.data.projects);
    const projects = await readChosenWorkflow(client, await loadWatchedRepositories(), picked, parsed.data.workflow);
    if (!projects.some((project) => project.workflows?.[0]?.definition?.kind === "dispatchable")) {
      return { status: "failed", message: copy.workflow.notDispatchable };
    }
    const checked = checkWorkflowInputs(getWorkflowInputFields(projects, picked, parsed.data.workflow), parsed.data.inputs);
    if (!checked.ok) {
      return { status: "failed", message: getInputsMessage(copy, checked.error) };
    }
    inputs = checked.value;
  }
  // No forge access: nothing can be read or dispatched; the send refuses it with its own message.
  const result = await sendFromPanel({
    user,
    client,
    broadcastId: parsed.data.broadcastId,
    title: parsed.data.title,
    repositoryKeys: parsed.data.projects,
    content: { kind: "workflow", workflow: { path: parsed.data.workflow, inputs } },
  });
  if (!result.ok) {
    return { status: "failed", message: result.message };
  }
  revalidatePath(ACTIONS_PAGE, "layout");
  redirect(getBroadcastPath("workflow", result.id));
}
