// Every watched project's active workflows for the broadcast form (WD-1), read from the forge when the owner switches
// the form to "Run workflow": one read per project, a few at a time, never on a plain page view.
import { listWorkflows } from "../forge/workflows.ts";
import type { ForgeClient } from "../forge/client.ts";
import type { ProjectWorkflows } from "./workflow-choices.ts";

/** How many projects' workflows are read at once. */
const READ_CONCURRENCY = 4;

export async function readWorkflowListing(
  client: ForgeClient,
  repositories: readonly { readonly key: string; readonly fullName: string }[],
): Promise<ProjectWorkflows[]> {
  const listing: ProjectWorkflows[] = [];
  const pending = [...repositories];
  const readNext = async (): Promise<void> => {
    for (let repository = pending.shift(); repository !== undefined; repository = pending.shift()) {
      const [owner = "", name = ""] = repository.fullName.split("/");
      const workflows = await listWorkflows(client, owner, name);
      listing.push({ key: repository.key, fullName: repository.fullName, workflows: workflows.ok ? workflows.value : null });
    }
  };
  await Promise.all(Array.from({ length: Math.min(READ_CONCURRENCY, pending.length) }, readNext));
  // In the list's order, whichever read finished first.
  return repositories.flatMap((repository) => listing.filter((entry) => entry.key === repository.key));
}
