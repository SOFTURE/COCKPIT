# Research: scheduled-task-creator-lock

## Today
- `app/(app)/scheduled/actions.ts`: create, edit, delete, run now and pause/resume call `requireUser()` only.
- `src/scheduled/save-scheduled-task.ts` `editScheduledTask(context, id, fields)`: reads the task
  (`findScheduledTask`), refuses `not_found` / `not_editable`, checks fields, conditional update.
- `src/scheduled/delete-scheduled-task.ts` `removeScheduledTask(db, id)`: deletes first (conditional on status), reads
  only to explain a refusal.
- `src/scheduled/pause-scheduled-task.ts` `setScheduledTaskPause(context, id, isPaused)`: reads, refuses, updates.
- `src/scheduled/run-scheduled-task.ts` `runScheduledTaskNow(deps, id)`: claims first, reads only to explain a refusal;
  `runClaimedTask` sends with `sentBy: task.createdBy`.
- `StoredScheduledTask.createdBy` (non-null) is the creator's user id; it never changes after creation, so a check on
  a read before a conditional write has no race.
- Admin: `hasRole(ADMIN_ROLE)` from `@softure-ai/auth/next` (used in `settings/(main)/page.tsx`).
- Errors: `ScheduledTaskErrorCode` + `messages.{en,pl}.scheduled.errors` (the type forces every key);
  `getErrorField` maps codes to a dialog field, others to `null`.
- Tests: `tests/scheduled/save-scheduled-task.test.ts` (edit, delete), `repeat-scheduled-task.test.ts` (pause, edit),
  `run-scheduled-task.test.ts` (run now); PGlite via `createTestContext`.
- No MCP tool or other caller touches these four functions.

## Risks
- Delete and run now must check before their first write; both get a read first.
