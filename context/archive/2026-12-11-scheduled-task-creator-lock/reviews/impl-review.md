# Implementation review: scheduled-task-creator-lock

Verdict: approved, no findings.

- Matches the plan: `scheduled-task-access.ts` holds the rule; `editScheduledTask` refuses anyone but the creator,
  `removeScheduledTask`, `setScheduledTaskPause` and `runScheduledTaskNow` refuse anyone but the creator or an admin,
  each with `scheduled.not_allowed` before its first write (delete and run now read the task first).
- The actions build the actor from `requireUser()` and `hasRole(ADMIN_ROLE)`; the worker's firing is untouched.
- An unknown task answers as before (`not_found`, or no failure for a delete), so a refusal reveals nothing new.
- Messages: `not_allowed` in en and pl; the refusal shows under the row's title or in the dialog (field `null`).
- Tests: a member is refused all four actions (task unchanged, no broadcast, no issue); an admin is refused edit and
  may pause, resume, run now (the broadcast still names the creator) and delete; 4 of them fail with the check
  removed. Gates: typecheck, lint, 217 files / 1728 tests green.
