---
change_id: routines-admin-only
title: "Only an admin manages a project's routines"
status: archived
roadmap_item: null
branch: claude/project-thread-kf51yx
created: 2026-12-11
updated: 2026-12-11
archived_at: 2026-12-11
---

## Intent
Adding a routine, replacing its token, testing it, switching it on or off and deleting it require the admin role, as
every other configuration action does (FR-16: teammates see and answer, the configuration stays the owner's). A
teammate still sees the Routines tab and can Retry the wake of one issue; the controls that change a routine are not
shown to them, and the server refuses them if sent anyway.

## Context
Issue #307 (found by the quality and security review #306, severity important): the routine actions in
`app/(app)/routines/actions.ts` check only `requireUser()`. A teammate could change where a project's cockpit commands
are delivered, or disable or remove the owner's routines.

## Constraints
- Owns: `app/(app)/routines/actions.ts`, `app/(app)/projects/[owner]/[name]/page.tsx` (the RoutinesSection call only),
  `src/routines/routines-section.tsx`, `tests/routines/routine-actions-admin.test.ts`,
  `tests/routines/routine-row-markup.test.tsx`, `e2e/team.spec.ts`.
- Retry of one issue's wake stays open to every signed-in member: it re-sends a wake the project already asked for
  (answering), it changes no configuration.
- No release, tag, publish or deploy.

## Notes
- Frame skipped: the issue names the outcome and the expected check; research confirmed it in the code.

## Decisions (auto)
- Test is configuration too: it fires the routine with its stored token and records a last call, so it requires the
  admin role with the four actions the issue lists.
- A non-admin's page hides Add, the switch and the row menu, and shows the enabled state as text (the existing
  Enabled / Disabled copy), so no control leads to a refusal.
- `requireAdmin()` redirects a non-admin to `/`, as the Settings and Team actions do; no new error copy.

## Done
Only an admin adds, tests, switches or deletes a project's routine; a teammate sees the Routines tab read-only and
can still Retry one issue's wake (issue #307). No owner step.
