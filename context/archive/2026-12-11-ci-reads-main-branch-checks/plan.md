# Plan: ci-reads-main-branch-checks

## Approach
Pure picking in `src/forge/runs.ts` (which runs are the main branch's CI, and a summary over a commit's runs),
then the scan and the history drop failed runs that never started (zero jobs) before summarising.

## Phase 1: Picking (TDD)
- 1.1 Red tests in `tests/forge/runs.test.ts`: `findMainBranchCi` prefers `ci.yml`; without it summarises the newest
  commit's completed push runs (any workflow but quality review and deploy), failed if any failed; ignores
  scheduled/dispatched runs; null when none. `isMainBranchCiRun` covers both.
- 1.2 `WorkflowRun.event`, `isMainBranchCiRun`, `findMainBranchCiRuns`, `findMainBranchCi`; `isNeverStarted`.
Done when: new cases fail on master and pass.

## Phase 2: Scan and history (TDD)
- 2.1 Red scan test (`tests/scan/scan-projects.test.ts`): a main branch with a green `context-doctor` push run and no
  `ci.yml` stores that run, pull request not read; a pull request whose only failing run has zero jobs stores no
  red CI (the remaining runs decide, or null).
- 2.2 `forge-facts.ts`: candidate runs → drop failed runs with zero jobs (`getRunJobs`), rate limit propagates →
  summarise. History: `buildHistoryRuns` and `hasNoMainBranchCi` use `isMainBranchCiRun`.
- 2.3 Gates: typecheck, lint, test.
Done when: unit tests and gates pass.

## Phase 3: Merge
- 3.1 PR CI green on every job; merge; master CI green on the merge commit; comment and close #326.

## Progress
### Phase 1: Picking
- [x] 1.1 Red tests: 7 of 18 failed on master (`npx vitest run tests/forge/runs.test.ts`)
- [x] 1.2 Implementation: `WorkflowRun.event`, `isMainBranchCiRun`, `findMainBranchCiRuns`, `isNeverStartedCandidate`; `findLastCiRun` replaced
### Phase 2: Scan and history
- [x] 2.1 Red scan tests: 2 of 2 failed before the change; history case failed with the old `build-history.ts`
- [x] 2.2 Implementation: `dropNeverStarted` (jobs read per failed candidate) on main and PR runs; history uses `isMainBranchCiRun`
- [x] 2.3 Gates green: typecheck, lint, test (full suite); e2e fixture `pr-checks-app` gives its failed run the job it ran (ef158ba), local e2e of ci-from-pull-request, overview, project-error-tab: 7 passed
### Phase 3: Merge
- [x] 3.1 PR #327 CI green on every job (gates, e2e, deploy-dry-run, cli-package, context-doctor) on ef158ba; merge and master CI follow the go
