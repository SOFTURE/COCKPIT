// The workflow choices of the broadcast form: every watched project's active workflows, merged by file path (WD-1), of
// which only the ones whose file takes `workflow_dispatch` are offered (WD-2); for the picked projects, which of them
// lack the chosen workflow or could not be read, and which files could not be read or parsed. Pure: the form
// recomputes it whenever the picks change.
import type { WorkflowDefinition } from "../forge/workflow-definition.ts";

export interface ProjectWorkflow {
  readonly path: string;
  readonly name: string;
  /** What the file declares for a dispatch; null when the file could not be read. */
  readonly definition: WorkflowDefinition | null;
}

export interface ProjectWorkflows {
  readonly key: string;
  readonly fullName: string;
  /** The project's active workflows; null when COCKPIT could not read them. */
  readonly workflows: readonly ProjectWorkflow[] | null;
}

export interface WorkflowChoice {
  readonly path: string;
  /** The name the first project that has it gives it. */
  readonly name: string;
  /** How many of the picked projects can dispatch it. */
  readonly pickedCount: number;
}

export interface NotRunnableWorkflow {
  readonly path: string;
  /** The picked projects whose file at this path could not be read or parsed. */
  readonly projects: readonly string[];
}

export interface WorkflowChoices {
  /** Dispatchable workflows of the picked projects, by path; empty when none of them has one. */
  readonly choices: readonly WorkflowChoice[];
  /** Picked projects that cannot dispatch the chosen path (empty with no path chosen). */
  readonly missing: readonly string[];
  /** Picked projects whose workflows could not be read. */
  readonly unreadable: readonly string[];
  /** Files of the picked projects listed as not runnable: never guessed, never offered. */
  readonly notRunnable: readonly NotRunnableWorkflow[];
}

/** Whether the project can dispatch the workflow at `path` (its file takes `workflow_dispatch`). */
export function canDispatch(project: ProjectWorkflows, path: string): boolean {
  return project.workflows?.some((workflow) => workflow.path === path && workflow.definition?.kind === "dispatchable") ?? false;
}

export function getWorkflowChoices(projects: readonly ProjectWorkflows[], picked: ReadonlySet<string>, chosenPath: string | null): WorkflowChoices {
  const pickedProjects = projects.filter((project) => picked.has(project.key));
  const byPath = new Map<string, { name: string; pickedCount: number }>();
  const notRunnable = new Map<string, string[]>();
  for (const project of pickedProjects) {
    for (const workflow of project.workflows ?? []) {
      const kind = workflow.definition?.kind ?? "invalid";
      if (kind === "dispatchable") {
        const known = byPath.get(workflow.path);
        byPath.set(workflow.path, { name: known?.name ?? workflow.name, pickedCount: (known?.pickedCount ?? 0) + 1 });
      } else if (kind === "invalid") {
        notRunnable.set(workflow.path, [...(notRunnable.get(workflow.path) ?? []), project.fullName]);
      }
    }
  }
  const choices = [...byPath.entries()]
    .map(([path, choice]) => ({ path, ...choice }))
    .sort((a, b) => a.path.localeCompare(b.path));
  const unreadable = pickedProjects.filter((project) => project.workflows === null).map((project) => project.fullName);
  const missing =
    chosenPath === null ? [] : pickedProjects.filter((project) => project.workflows !== null && !canDispatch(project, chosenPath)).map((project) => project.fullName);
  return {
    choices,
    missing,
    unreadable,
    notRunnable: [...notRunnable.entries()].map(([path, names]) => ({ path, projects: names })).sort((a, b) => a.path.localeCompare(b.path)),
  };
}
