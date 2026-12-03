---
change_id: e2e-delete-waits-for-confirmation
title: "Delete e2e steps wait for the confirmation to close before reading the list or leaving the page"
status: archived
roadmap_item: null
branch: claude/project-thread-lkcyzs
created: 2026-12-03
updated: 2026-12-03
archived_at: 2026-12-03
---

## Intent
`e2e/grouped-projects.spec.ts` ("a deleted group's projects show under No group on the projects list") failed in the
"e2e under load" run on master f1d9668 (issue #270): after deleting the group Fir desk on Settings, `/projects` still
showed its section. The group was never deleted. Make every e2e delete through a confirmation dialog wait until the
dialog closes (the action settled) before it reads the list or navigates, through one shared helper.

## Context
- Failure: https://github.com/SOFTURE/COCKPIT/actions/runs/47066586804/job/144115027712 (`section(page, FIR)` count 1
  at grouped-projects.spec.ts:172; the failure snapshot also lists Fir desk with fir-app in the sidebar, so the group
  still existed; no "deleting a project group failed" log).
- Both confirmations (theme-notion `RowActionsMenu`, `src/shell/confirm-delete-button.tsx`) keep the dialog open with
  "Deleting…" until the server action settles. While a modal alert dialog is open, the rest of the page is
  `aria-hidden`, so a role locator such as the group's row resolves to nothing: `expect(row).toHaveCount(0)` passed
  at once, and `page.goto("/projects")` left the page before the delete request reached the server.

## Constraints
- Owns: `e2e/confirm-dialog.ts` (new), `e2e/grouped-projects.spec.ts`, `e2e/project-groups.spec.ts`,
  `e2e/project-settings.spec.ts`, `e2e/scheduled.spec.ts`, `e2e/broadcast.spec.ts`.
- No retry, no longer timeout, no sleep; every asserted behaviour stays.
- No app change: the dialog closing only once the action settled is the intended behaviour.

## Notes
- frame skipped: the cause is reproduced by holding the delete's server action for 3 s (same failure as CI) and
  confirmed by probes (the row count reads 0 while the dialog is still open showing "Deleting…").

## Decisions (auto)
- One helper `confirmAndWait(dialog, button)` presses the confirm button and waits for the dialog to close; every delete
  confirmation in the suite uses it, including the two that already waited inline (one standard).

## Done
- Every delete confirmation in the e2e suite goes through `confirmAndWait`, which waits for the dialog to close (the
  action settled) before the list is read or the page is left; with the delete's server action held 3 s the fixed
  test passes and the old one fails exactly as in CI.
- Merged with all CI jobs green; the next release carries it (release.owner: true). Closes #270.
