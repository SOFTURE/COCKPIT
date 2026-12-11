# Plan: test-template-before-workers

## Approach
A second Vitest `globalSetup` entry, after the package's, migrates the suite's module set once and stores it in the
run's folder; every worker then only loads the stored template.

## Phase 1: Template before workers (TDD)
- 1.1 Red test `tests/test-template-ready.test.ts`: the run's template folder holds exactly one stored template before
  the file opens a database. Fails on master when the file runs alone.
- 1.2 `tests/support/build-test-template.ts` (`createTestDatabase(config.modules)`, close) listed in
  `vitest.config.mts` after `@softure-ai/db/testing/global-setup`.
- 1.3 Evidence: full run under 2x CPU oversubscription, max `createTestDatabase` time before/after.
- 1.4 Gates: typecheck, lint, test.
Done when: the red test passes, the max call time drops below 2 s under load, gates green.

## Phase 2: Merge
- 2.1 After PR #333 merges: master merged in, PR CI green on every job, merge, master CI green on the merge commit.

## Progress
### Phase 1: Template before workers
- [x] 1.1 Red test: failed on master alone (`expected [] to have a length of 1 but got +0`)
- [x] 1.2 Second globalSetup entry; the red test and `tests/mcp/broadcast-tool.test.ts` pass (23 tests)
- [x] 1.3 Under 2x oversubscription: master first-wave calls 5.1–5.3 s; after, max 1.36 s over 360 calls
- [x] 1.4 Gates green: typecheck, lint, test (226 files, 1791 tests)
### Phase 2: Merge
- [x] 2.1 PR #334 CI green on every job (gates, e2e, deploy-dry-run, cli-package, context-doctor) on 6ed1aab; master merged in after #333 (no conflict), gates re-run green
