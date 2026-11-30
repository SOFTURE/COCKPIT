// The workflows of a watched repository (WD-1): the active ones a workflow broadcast can pick, by file path. Read with
// the token that reads the repository (`Actions: read`, which the scan's run reads already need).
import { z } from "zod";
import type { ForgeClient, ForgeReadFailure } from "./client.ts";

/** Workflows read per repository at most (one page). */
const MAX_WORKFLOWS = 100;

/** Where the forge keeps a repository's workflow files; a dispatch names the file below it. */
export const WORKFLOWS_DIRECTORY = ".github/workflows/";

const WORKFLOW_PATH = /^\.github\/workflows\/[A-Za-z0-9._-]+\.ya?ml$/;

const workflowsSchema = z.object({
  workflows: z.array(z.object({ name: z.string(), path: z.string(), state: z.string() })),
});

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
