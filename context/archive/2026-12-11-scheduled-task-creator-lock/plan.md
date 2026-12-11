# Plan: scheduled-task-creator-lock

## Approach
A pure access module `src/scheduled/scheduled-task-access.ts`: `ScheduledTaskActor { userId, isAdmin }`,
`canEditScheduledTask` (creator only) and `canManageScheduledTask` (creator or admin). Each of the four domain
functions takes the actor and refuses `scheduled.not_allowed` after `not_found`, before any write. The actions build
the actor from `requireUser()` and `hasRole(ADMIN_ROLE)`. New message `not_allowed` in en and pl.

## Phase 1: Creator lock (TDD)
- 1.1 Red tests: a non-creator member is refused edit, delete, pause, run now (task unchanged, no broadcast); an
  admin who is not the creator is refused edit but may delete, pause and run now; the creator may do all. Existing
  tests pass the creator as actor. Unit test of the access module.
- 1.2 Implement the access module, the error code and messages, the four functions and the actions.
- 1.3 Gates: typecheck, lint, test.
Done when: the new tests fail without the check and pass with it; gates green.

## Phase 2: Merge
- 2.1 PR CI green on every job (gates, e2e, deploy-dry-run, cli-package, context-doctor); merge after the
  coordinator's slot; master CI green on the merge commit.

## Progress
### Phase 1: Creator lock
- [x] 1.1 Red tests: `tests/scheduled/scheduled-task-access.test.ts`; 4 fail with the check removed (`npx vitest run tests/scheduled/scheduled-task-access.test.ts`)
- [x] 1.2 Implementation: access module, `scheduled.not_allowed` (en, pl), the four domain functions and the actions
- [x] 1.3 Gates green: typecheck, lint, test (217 files, 1728 tests)
### Phase 2: Merge
- [x] 2.1 Pull request CI green on every job (gates, e2e, deploy-dry-run, cli-package, context-doctor) on a03a7b5 (PR #314), re-checked on the final head before the merge
