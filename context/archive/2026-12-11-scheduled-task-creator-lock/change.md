---
change_id: scheduled-task-creator-lock
title: "Only a scheduled task's creator changes what it sends"
status: archived
roadmap_item: null
branch: claude/project-thread-139wt8
created: 2026-12-11
updated: 2026-12-11
archived_at: 2026-12-11
---

## Intent
A scheduled task sends its broadcast under its creator's name, so only the creator may change what it sends (edit).
The creator or an admin may delete it, pause or resume it, or run it now; any other member is refused with a clear
message and nothing changes.

## Context
Issue #308, from the code and security review in #306: the scheduled task actions in `app/(app)/scheduled/actions.ts`
check only `requireUser()`, while a run sends with `sentBy: task.createdBy` (`src/scheduled/run-scheduled-task.ts`).
A member could rewrite another member's task and the cockpit issues would still name the original creator, and
projects in autonomous mode treat a cockpit issue as the owner's word.

## Constraints
- Owns: `app/(app)/scheduled/actions.ts`, `src/scheduled/{save,delete,pause,run}-scheduled-task.ts`,
  `src/scheduled/scheduled-task-access.ts` (new), `src/scheduled/scheduled-task-errors.ts`, `messages/{en,pl}.ts`
  (one new error), `tests/scheduled/*`.
- The worker's scheduled firing (`runDueScheduledTasks`) is not a member action and is unchanged.
- No release, tag, publish or deploy.

## Notes
- Frame skipped: the issue names the cause, the expected rule and the tests.

## Decisions (auto)
- Policy: edit is the creator's only. An admin editing would still send under the creator's name, which is exactly
  the harm in #308; re-attributing the sender to the last editor would let a member take over another's task.
  Delete, pause/resume and run now do not change the content, so the creator or an admin may do them (an admin can
  stop a task, e.g. one left by a former member).
- The check lives in the domain functions (they take the acting member), so the tests cover it without the
  Next.js runtime; the actions pass `{ userId, isAdmin }` from `requireUser()` and `hasRole(ADMIN_ROLE)`.
- The row menu stays as it is: a refused action shows the new message under the row's title (the existing refusal
  path), so no UI change and no new e2e flow.

## Done
Only a scheduled task's creator can edit it; only the creator or an admin can delete, pause, resume or run it now.
Anyone else gets "not allowed" and nothing changes (issue #308). No owner step.
