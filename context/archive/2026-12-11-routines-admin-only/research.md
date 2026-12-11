# Research: routines-admin-only

## Today
- `app/(app)/routines/actions.ts`: `addRoutineAction`, `replaceRoutineTokenAction`, `testRoutineAction`,
  `setRoutineEnabledAction`, `deleteRoutineAction` and `retryIssueWakeAction` each start with `await requireUser()`.
- `src/security/require-admin.ts`: `requireAdmin()` calls `authorizeRole(ADMIN_ROLE)` from `@softure-ai/auth/next` and
  redirects anyone else to `/`. Used by `app/(app)/settings/actions.ts`, `settings/team/actions.ts` and the project
  page's health folder action.
- `app/(app)/projects/[owner]/[name]/page.tsx` already loads `hasRole(ADMIN_ROLE)` as `isAdmin` (it gates the Settings
  tab) and renders `RoutinesSection` with every action.
- `src/routines/routines-section.tsx`: the section's Add dialog, each row's `RoutineEnabledSwitch` and
  `RoutineRowMenu` (Test, Replace token, Delete). Retry lives in `FiredIssueRow` (Recent fires card).
- `retryIssueWakeAction` is also used by the inbox, the broadcast page and the actions page (answering paths).

## Tests
- No test calls a server action today; source checks exist (`tests/project-page/repair-issue.test.ts`). A behaviour test
  can import the actions with `vi.mock` for `@softure-ai/auth/next`, `next/navigation` and `next/cache`, and assert a
  non-admin is redirected before anything is read or stored.
- `tests/routines/routine-row-markup.test.tsx` renders `RoutinesSection` statically.
- `e2e/team.spec.ts` signs in as the fictional teammate (no admin role) and checks Settings hides admin cards.

## Risks
- `require-admin.ts` imports `server-only`; under vitest the import must resolve (the mock of the module path avoids it
  if needed).
- e2e: one more check in the existing teammate test, read-only, on the seeded project; no new waits on scans.
