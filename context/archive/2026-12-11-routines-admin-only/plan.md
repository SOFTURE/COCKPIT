# Plan: routines-admin-only

## Approach
The five routine-changing actions call `requireAdmin()` instead of `requireUser()`; Retry stays `requireUser()`. The
project page passes `canManage={isAdmin}` to `RoutinesSection`; without it the section shows no Add button, and each
row shows its enabled state as text instead of the switch and the row menu.

## Key decisions
- Behaviour test of the actions with module mocks (auth, navigation, cache, database); a non-admin call throws the
  redirect and touches no storage.
- UI keeps the same row layout (`ListEntry` slots); only the controls drop out.

## Phase 1: Server check (TDD)
- 1.1 Red test `tests/routines/routine-actions-admin.test.ts`: for each of add, replace token, test, enable/disable and
  delete, a signed-in non-admin is redirected to `/` and the database is never opened; Retry still runs for a member.
- 1.2 Switch the five actions to `requireAdmin()`.
Done when: the test fails on master's code and passes with the change.

## Phase 2: Hide the controls from a non-admin (TDD)
- 2.1 Red markup test in `routine-row-markup.test.tsx`: with `canManage={false}` no Add button, no switch, no row menu,
  the state shows as text; with `true` unchanged.
- 2.2 `RoutinesSection` `canManage` prop; page passes `isAdmin`.
- 2.3 e2e: in `team.spec.ts`, the teammate opens the project's Routines tab and sees no Add routine button, no switch
  and no row menu.
- 2.4 Gates: typecheck, lint, test; e2e locally for `team.spec.ts` and the routines specs.
Done when: unit and e2e checks pass.

## Phase 3: Merge
- 3.1 PR CI green on every job; merge after the coordinator's go; master CI green on the merge commit.

## Progress
### Phase 1: Server check
- [x] 1.1 Red test: 5 of 5 refusals failed on master's code (`npx vitest run tests/routines/routine-actions-admin.test.ts`)
- [x] 1.2 Implementation: the five actions call `requireAdmin()`; Retry keeps `requireUser()`
### Phase 2: Hide the controls
- [x] 2.1 Red markup test: the teammate case failed before the prop existed
- [x] 2.2 Implementation: `RoutinesSection` `canManage`, page passes `isAdmin`
- [x] 2.3 e2e: `team.spec.ts` checks the teammate's Routines tab; full local e2e 216 passed
- [x] 2.4 Gates green: typecheck, lint, test (217 files, 1734 tests)
### Phase 3: Merge
- [x] 3.1 PR #315 CI green on every job (gates, e2e, deploy-dry-run, cli-package, context-doctor), checked on the final head before the merge
