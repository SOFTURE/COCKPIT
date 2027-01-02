# Research: ci-usage-measured-weekly

Measured on 2027-01-02 06:41Z from the forge's runs and jobs, every attempt included. Minutes are job time, start to end.

## Usage
- Last 7 days: **621 job minutes** in 14 merges. Since 2027-01-01: 144.
- Every job ran on `ubuntu-latest`. The repository is public, so its standard runners are free: **0 USD**, nothing on a
  paid provider.
- No job was run again. Two jobs failed in the week.

| Workflow | Job | Event | Jobs | Minutes |
| --- | --- | --- | ---: | ---: |
| ci | e2e | push | 14 | 128 |
| ci | e2e | pull_request | 15 | 124 |
| ci | gates | pull_request | 15 | 59 |
| ci | gates | push | 14 | 52 |
| CodeQL (security) | javascript-typescript | pull request, push, weekly | 31 | 47 |
| ci | deploy-dry-run | pull_request | 15 | 42 |
| ci | deploy-dry-run | push | 14 | 38 |
| CodeQL (code quality) | javascript-typescript | pull request, push, weekly | 31 | 34 |
| CodeQL (security) | python | pull request, push, weekly | 31 | 26 |
| CodeQL (code quality) | python | pull request, push, weekly | 31 | 23 |
| CodeQL (security) | actions | pull request, push, weekly | 31 | 19 |
| ci | cli-package | both | 29 | 12 |
| deploy, release | all | workflow_dispatch | 10 | 10 |
| ci | context-doctor | both | 29 | 4 |
| roadmap-sync, Dependabot | all | push, weekly | 15 | 3 |

## Where it goes
- **Every merge is tested twice.** All 14 merges of the week gave master exactly the tree the pull request had just been
  tested on, and `ci` ran again in full on it: 223 minutes without `context-doctor`.
- **A bump of the development skills runs the browser tests.** 6 merged pull requests changed only the installed skills,
  their version and `context/`; e2e and the deploy dry run took 67 minutes on them.
- **The code is analysed twice.** GitHub's code quality analysis runs CodeQL beside the security analysis: 57 minutes. The
  security analysis also reads Python, and every tracked Python file is an installed skill: 26 minutes.

## Looked at and left alone
- Caches: `npm ci` takes 13 to 15 s with the cache, the build 27 s. Little to gain.
- `concurrency` with cancelling is there already. Runs for `context/` or documents alone: none in the week.
- Schedules: Dependabot and the two weekly CodeQL runs only.
- e2e takes 7 minutes of tests with four workers; splitting it would cost more minutes, not fewer.
- Lint (40 s) and unit tests (157 s) run once per pull request and guard every merge.

## The measurement
- `GET /actions/runs` and `/actions/runs/{id}/jobs?filter=all` give everything, also for CodeQL's runs. One week is about
  120 requests and 12 s; the listing stops at 1000 runs, which a month here can pass (1203 in December), so the report
  measures a week and fails loudly instead of counting a part.
- Node 22 runs TypeScript itself, so the job needs no `npm ci`.
