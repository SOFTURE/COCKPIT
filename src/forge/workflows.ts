// The workflows of a watched repository (WD-1): the active ones a workflow broadcast can pick, by file path, and what
// each declares for a dispatch (WD-2). Read with the token that reads the repository (`Actions: read`, `Contents: read`).
import { z } from "zod";
import type { ForgeClient, ForgeRead, ForgeReadFailure } from "./client.ts";
import { parseWorkflowDefinition, type WorkflowDefinition } from "./workflow-definition.ts";

/** Workflows read per repository at most (one page). */
const MAX_WORKFLOWS = 100;

/** Where the forge keeps a repository's workflow files; a dispatch names the file below it. */
export const WORKFLOWS_DIRECTORY = ".github/workflows/";

const WORKFLOW_PATH = /^\.github\/workflows\/[A-Za-z0-9._-]+\.ya?ml$/;

const workflowsSchema = z.object({
  workflows: z.array(z.object({ name: z.string(), path: z.string(), state: z.string() })),
});

const contentsSchema = z.object({ type: z.literal("file"), encoding: z.literal("base64"), content: z.string() });

export interface ListedWorkflow {
  /** `.github/workflows/<file>`. */
  readonly path: string;
  /** The workflow's `name:` as the forge reports it (text from the watched repository). */
  readonly name: string;
}

/** Whether `path` names a workflow file COCKPIT can dispatch (`.github/workflows/<file>.yml`). */
export function isWorkflowPath(path: string): boolean {
  return WORKFLOW_PATH.test(path);
}

/** The file name a dispatch names (`deploy.yml` of `.github/workflows/deploy.yml`). */
export function getWorkflowFile(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

/** The repository's active workflow files, by path; dynamic workflows (code scanning, Pages) are left out. */
export async function listWorkflows(
  client: ForgeClient,
  owner: string,
  name: string,
): Promise<{ readonly ok: true; readonly value: ListedWorkflow[] } | ({ readonly ok: false } & ForgeReadFailure)> {
  const answer = await client.getJson(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/actions/workflows?per_page=${String(MAX_WORKFLOWS)}`,
    workflowsSchema,
  );
  if (!answer.ok) {
    return answer;
  }
  const workflows = answer.value.workflows
    .filter((workflow) => workflow.state === "active" && isWorkflowPath(workflow.path))
    .map((workflow) => ({ path: workflow.path, name: workflow.name }))
    .sort((a, b) => a.path.localeCompare(b.path));
  return { ok: true, value: workflows };
}

/**
 * What one workflow file declares for a dispatch (WD-2), read on the repository's default branch through the contents
 * API (`Contents: read`, which the state read needs already).
 */
export async function readWorkflowDefinition(client: ForgeClient, owner: string, name: string, path: string): Promise<ForgeRead<WorkflowDefinition>> {
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  const answer = await client.getJson(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/contents/${encodedPath}`, contentsSchema);
  if (!answer.ok) {
    return answer;
  }
  const text = Buffer.from(answer.value.content.replaceAll("\n", ""), "base64").toString("utf8");
  return { ok: true, value: parseWorkflowDefinition(text) };
}
