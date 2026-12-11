# Implementation review: routines-admin-only

Verdict: approved, no findings.

- Matches the plan: add, replace token, Test, enable/disable and delete call the shared `requireAdmin()` (redirect to
  `/` for anyone else), before any form is parsed or storage is read; Retry keeps `requireUser()` and still works for
  a teammate from the inbox, the broadcast page and the Routines tab.
- The page passes `canManage={isAdmin}` (already loaded for the Settings tab, no extra query). A teammate's section
  has no Add button, and each row shows Enabled / Disabled as text in the switch's place with no row menu; the
  admin's rows are unchanged, so the CT-22/CT-26 layout tests stay as they were.
- Tests: `tests/routines/routine-actions-admin.test.ts` was red on master's code (5 of 5 refusals) and is green; the
  markup test covers both roles; `e2e/team.spec.ts` checks the teammate's Routines tab on a real server.
- No new user-visible copy, no token in any log or answer.
