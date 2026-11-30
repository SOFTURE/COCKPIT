// The workflow choices of the broadcast form (WD-1): every watched project's active workflows, merged by file path, and
// for the picked projects which of them lack the chosen workflow or could not be read. Pure: the form recomputes it
// whenever the picks change.

export interface ProjectWorkflows {
  readonly key: string;
  readonly fullName: string;
  /** The project's active workflows; null when COCKPIT could not read them. */
  readonly workflows: readonly { readonly path: string; readonly name: string }[] | null;
}

export interface WorkflowChoice {
  readonly path: string;
  /** The name the first project that has it gives it. */
  readonly name: string;
  /** How many of the picked projects have it. */
  readonly pickedCount: number;
}

export interface WorkflowChoices {
  /** Workflows of the picked projects, by path; empty when none of them has one. */
  readonly choices: readonly WorkflowChoice[];
  /** Picked projects that lack the chosen path (empty with no path chosen). */
  readonly missing: readonly string[];
  /** Picked projects whose workflows could not be read. */
  readonly unreadable: readonly string[];
}

export function getWorkflowChoices(projects: readonly ProjectWorkflows[], picked: ReadonlySet<string>, chosenPath: string | null): WorkflowChoices {
  const pickedProjects = projects.filter((project) => picked.has(project.key));
  const byPath = new Map<string, { name: string; pickedCount: number }>();
  for (const project of pickedProjects) {
    for (const workflow of project.workflows ?? []) {
      const known = byPath.get(workflow.path);
      byPath.set(workflow.path, { name: known?.name ?? workflow.name, pickedCount: (known?.pickedCount ?? 0) + 1 });
    }
  }
  const choices = [...byPath.entries()]
    .map(([path, choice]) => ({ path, ...choice }))
    .sort((a, b) => a.path.localeCompare(b.path));
  const unreadable = pickedProjects.filter((project) => project.workflows === null).map((project) => project.fullName);
  const missing =
    chosenPath === null
      ? []
      : pickedProjects
          .filter((project) => project.workflows !== null && !project.workflows.some((workflow) => workflow.path === chosenPath))
          .map((project) => project.fullName);
  return { choices, missing, unreadable };
}
