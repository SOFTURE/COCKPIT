# Research: ci-reads-main-branch-checks

## How it works today
- `getMainBranchRuns` reads `actions/runs?branch=<main>&exclude_pull_requests=true` (100 newest). `findLastCiRun`
  takes the newest completed run whose workflow file is `ci.yml`/`ci.yaml` (`isCiRun`).
- No such run → `readLastMergedCi` reads the last merged PR's head runs and `summarizePullRequestCi` (every workflow
  but quality review and deploy; any `failure`/`timed_out`/`startup_failure` → failed).
- The stored CI drives `ci_failed` in the broken-project rule and the repair command text (`src/forge/issues.ts:312`).
- The project page history uses the same split (`buildHistoryRuns`, `hasNoMainBranchCi`, `readPullRequestRuns`).
- `read-doctor.ts` orders `isCiRun` runs first for its jobs fallback; unaffected.

## Evidence (issue #326, read-only forge reads)
- Run 48760575109: `context-doctor.yml`, event `pull_request`, actor `github-actions[bot]`, `failure`, jobs 0.
- Main branch runs: `context-doctor.yml` push runs `success` on the merge commit and the ten before;
  `quality-review.yml`, `auto-release.yml`, `integration-tests.yml` by `workflow_dispatch`, `ci-usage.yml` by
  `schedule`. No `ci.yml`.

## What the change touches
- `WorkflowRun` gains the run's `event` (already in the answer, so no new read).
- A new read per failed candidate run: `getRunJobs` (exists, Actions: read).

## Risks
- More reads per scan: only for failed candidate runs, at most a handful per project.
- A rate limit on the jobs read stops the scan like the other reads.
