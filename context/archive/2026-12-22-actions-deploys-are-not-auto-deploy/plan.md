# Plan: actions-deploys-are-not-auto-deploy

## Goal
Only a hosting platform's deployment, or a deploy workflow that runs on a push, marks a project auto-deployed.

## Out of scope
Finding a deploy workflow by any file name; a project Actions deploys on every merge from a file other than `deploy.yml`.

## Approach
Split the production deployments by who wrote them. Those of Actions become runs and go through the path the runs of
`deploy.yml` take, so the version, the report, what waits and the pages need no second implementation. Rejected: only
switching the flag off, since Deploys would still call GitHub Actions a hosting platform and show a commit as the version.

## Phase 1: Fix
Discipline: TDD.
- `read-platform-deploys.ts`: answers either the platform's state or the Actions deployments as runs.
- `read-deploy.ts`: both sources of runs share one function.
- Messages and comments that name the deploy source.
- Tests: `read-platform-deploys`, `release-freshness`, a case of the release matrix, the request budget.
- Done when (automated): the new tests fail on master and pass here; typecheck, lint and unit tests are green. The build and
  the e2e run in CI on the pull request, which merges only when every job is green.

## Progress
### Phase 1: Fix
#### Automated
- [x] 1.1 New tests red on `0227ddf` (8 cases failed there), green here
- [x] 1.2 typecheck, lint and unit tests green
