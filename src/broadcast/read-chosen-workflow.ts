// The chosen workflow's definition in each picked project (WD-2), read again when the form is sent so the inputs are
// checked against the files as they are now, never against what the browser says. A few projects at a time.
import type { ForgeClient } from "../forge/client.ts";
import { readWorkflowDefinition } from "../forge/workflows.ts";
import type { ProjectWorkflows } from "./workflow-choices.ts";

/** How many projects' files are read at once. */
const READ_CONCURRENCY = 4;

/** One entry per picked project, holding only the chosen workflow (its definition null when the file could not be read). */
export async function readChosenWorkflow(
  client: ForgeClient,
  repositories: readonly { readonly key: string; readonly fullName: string }[],
  picked: ReadonlySet<string>,
  path: string,
): Promise<ProjectWorkflows[]> {
  const pending = repositories.filter((repository) => picked.has(repository.key));
  const read = new Map<string, ProjectWorkflows>();
  const readNext = async (): Promise<void> => {
    for (let repository = pending.shift(); repository !== undefined; repository = pending.shift()) {
      const [owner = "", name = ""] = repository.fullName.split("/");
      const definition = await readWorkflowDefinition(client, owner, name, path);
      read.set(repository.key, {
        key: repository.key,
        fullName: repository.fullName,
        workflows: [{ path, name: "", definition: definition.ok ? definition.value : null }],
      });
    }
  };
  await Promise.all(Array.from({ length: Math.min(READ_CONCURRENCY, pending.length) }, readNext));
  return repositories.flatMap((repository) => read.get(repository.key) ?? []);
}
