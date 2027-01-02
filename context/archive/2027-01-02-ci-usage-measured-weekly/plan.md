# Plan: ci-usage-measured-weekly

## Goal
One workflow reports the week's CI usage and raises an issue above the budget; the savings found wait in a queued roadmap.

## Out of scope
Any change to an existing workflow, and every item of the roadmap.

## Approach
A dependency-free script: pure functions build the report, a thin runner reads the forge and writes the summary.
Rejected: a shell script over `gh` and `jq`, which could not be unit-tested; a file under `docs/`, which needs a commit a week.

## Phase 1: Measurement and roadmap
Discipline: test-after for the report, since its shape came from the first measurement.
- `scripts/ci-usage/build-usage-report.ts`: parse runs and jobs, group, compare with the budget, format.
- `scripts/ci-usage/report-usage.ts`: read, print, write the summary, open or comment on the finding's issue.
- `.github/workflows/ci-usage.yml`: weekly and on demand, `ubuntu-slim`, no install.
- `context/foundation/roadmaps/roadmap-ci-usage.md` with its backlog entries.
- Done when (automated): the tests cover reruns, skipped and running jobs, the budget's edge and paid runners; a run
  against the forge matches the research; gates, doctor and every CI job are green; a run on demand on master succeeds.

## Risks and rollback
The workflow may write issues; it opens at most one. Deleting the workflow file rolls everything back.

## Progress
### Phase 1: Measurement and roadmap
#### Automated
- [x] 1.1 Report tests and workflow tests green
- [x] 1.2 The script run against the forge: 620.6 minutes in 7 days, 12 s, no finding
- [x] 1.3 typecheck, lint, unit tests and doctor green
