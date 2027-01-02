# Plan: ci-cost-budget

## Goal
The overview, the inbox notice and `get_overview` show the month's CI cost against the budget, for all watched projects.

## Out of scope
Blocking anything, mail, earlier months, storage and cache costs of GitHub, and a cost column in the CLI.

## Approach
A module of its own (`modules/ci-usage`) stores each finished run's billed jobs; a job beside the scan fills it; a pure
function prices the stored minutes. Prices and runner classes come from `@softure-ai/ci-usage`.
Rejected: the package's own collector (reads the whole period each time, counts carried-over jobs twice); a step inside the
scan (a first read of a busy month would hold it up); GitHub's billing API (needs account administration rights).

Cost is counted per pool: one per GitHub account and one for Ubicloud. A pool's cost is what its jobs cost at list price
less its allowance, never below zero; projects and workflows share it in proportion. Ubicloud's invoice, when readable,
replaces its pool's amount.

## Phase 1: Reading and storing
Discipline: TDD for the collector's rules.
- `modules/ci-usage/`: runs, jobs, coverage per project, the invoice, the thresholds passed; reads and writes.
- `src/ci-usage/read-workflow-jobs.ts`: lists the runs of a window, splits it above 1,000, reads new or changed runs.
- `src/ci-usage/read-ubicloud-invoice.ts`, `src/ci-usage/measure-ci-usage.ts` and its job handler.
- Every pass lists the last 2 days; once a day, or after an incomplete pass, the last 31.
- Done when (automated): tests for reruns, a run read once, an old run rerun this month, the 1,000 limit, a refused
  project, a low request budget, a failed invoice, and each threshold recorded once.

## Phase 2: Showing
Discipline: TDD for the cost; test-after for markup.
- `src/ci-usage/build-ci-usage.ts`: totals, remainder, forecast, projects, workflows.
- The section on the overview, the notice on the inbox and the overview, `ciUsage` in `get_overview`.
- Settings in the compose file, the deploy workflow, `.env.example`, README; PRD FR-18; changelog.
- The owner entry for the Ubicloud key, in an open change of its own (the roadmap closed meanwhile).
- Done when (automated): cost tests with exact amounts; the e2e shows the section and confirms the notice, at desktop
  and phone width; screenshots looked at in light and dark; all gates, the e2e, the deploy dry run and CI green.

## Risks and rollback
The migration only adds a schema; its rollback is in the file. Reverting the change removes the rest.

## Progress
### Phase 1: Reading and storing
#### Automated
- [x] 1.1 Collector, invoice and pass tests green
### Phase 2: Showing
#### Automated
- [x] 2.1 Cost, markup and MCP tests green
- [x] 2.2 e2e green (241 passed); screenshots looked at, 1280 and 390 px, light and dark: the cards now stand in one row and the notice title wraps
- [x] 2.3 typecheck, lint, unit tests and doctor green; the deploy dry run needs Docker and runs as the pull request's required check
- [x] 2.4 A read of this repository's real month matches a count made by hand: 576 minutes both ways, workflow by workflow; 114 requests the first time, 2 the next
