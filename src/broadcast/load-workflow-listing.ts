// Every watched project's active workflows for the broadcast form (WD-1), read from the forge when the owner switches
// the form to "Run workflow": one read per project, a few projects at a time, never on a plain page view. Each workflow
// carries what its file declares for a dispatch (WD-2): one more read per file, on the default branch.
import { listWorkflows, readWorkflowDefinition } from "../forge/workflows.ts";
import type { ForgeClient } from "../forge/client.ts";
import type { ProjectWorkflow, ProjectWorkflows } from "./workflow-choices.ts";

/** How many projects' workflows are read at once. */
const READ_CONCURRENCY = 4;

/** One project's active workflows with their definitions; null when the list could not be read. */
export async function readProjectWorkflows(client: ForgeClient, fullName: string): Promise<ProjectWorkflow[] | null> {
  const [owner = "", name = ""] = fullName.split("/");
  const listed = await listWorkflows(client, owner, name);
  if (!listed.ok) {
    return null;
  }
  const workflows: ProjectWorkflow[] = [];
  for (const workflow of listed.value) {
    const definition = await readWorkflowDefinition(client, owner, name, workflow.path);
    workflows.push({ ...workflow, definition: definition.ok ? definition.value : null });
  }
  return workflows;
}

export async function readWorkflowListing(
  client: ForgeClient,
  repositories: readonly { readonly key: string; readonly fullName: string }[],
): Promise<ProjectWorkflows[]> {
  const listing: ProjectWorkflows[] = [];
  const pending = [...repositories];
  const readNext = async (): Promise<void> => {
    for (let repository = pending.shift(); repository !== undefined; repository = pending.shift()) {
      listing.push({ key: repository.key, fullName: repository.fullName, workflows: await readProjectWorkflows(client, repository.fullName) });
    }
  };
  await Promise.all(Array.from({ length: Math.min(READ_CONCURRENCY, pending.length) }, readNext));
  // In the list's order, whichever read finished first.
  return repositories.flatMap((repository) => listing.filter((entry) => entry.key === repository.key));
}
