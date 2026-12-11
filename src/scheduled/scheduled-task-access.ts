// Who may change a scheduled task (#308). A run sends its broadcast under the task's creator, and a cockpit issue is
// the sender's word, so only the creator changes what a task sends (edit). Deleting, pausing or resuming and running
// it now leave the content as the creator wrote it, so the creator or an admin may do them.
import type { StoredScheduledTask } from "../../modules/projects/scheduled-tasks.ts";

/** The signed-in member acting on a task. */
export interface ScheduledTaskActor {
  readonly userId: string;
  readonly isAdmin: boolean;
}

/** Whether the member may change the task's title, prompt, time, projects or repeat: its creator only. */
export function canEditScheduledTask(actor: ScheduledTaskActor, task: Pick<StoredScheduledTask, "createdBy">): boolean {
  return task.createdBy === actor.userId;
}

/** Whether the member may delete, pause, resume or run the task now: its creator or an admin. */
export function canManageScheduledTask(actor: ScheduledTaskActor, task: Pick<StoredScheduledTask, "createdBy">): boolean {
  return actor.isAdmin || canEditScheduledTask(actor, task);
}
