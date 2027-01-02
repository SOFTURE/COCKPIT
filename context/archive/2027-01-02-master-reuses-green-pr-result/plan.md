# Plan: master-reuses-green-pr-result

## Goal
A merge whose exact tree its pull request tested green runs only `context-doctor` on master. Everything else runs in full.

## Out of scope
Pull requests (they keep every job), `roadmap-sync` commits, and the required checks in the ruleset.

## Approach
A dependency-free decision over the forge's REST API, as a step of `context-doctor`, that answers yes only when every fact
was read and holds. The other jobs need `context-doctor` and run unless the answer is the plain yes.
Rejected: a separate job (a new required check, a repository setting); comparing by branch name or commit message.

## Phase 1: The decision and the workflow
Discipline: TDD for the decision's refusals.
- `scripts/ci-scope/find-tested-merge.ts`: the decision, pure over a `getJson`.
- `scripts/ci-scope/report-tested-merge.ts`: reads the forge, writes the step output and the job summary.
- `.github/workflows/ci.yml`: the step, its read permissions, and the condition on the four jobs.
- `README.md`: what runs when.
- Done when (automated): a test for every refusal; a test that exactly the checked jobs carry the exact condition; the
  decision run read-only over past merges answers as expected; every CI job green on the pull request.

## Risks and rollback
An untested commit reading as green. Every doubt, a failed read included, means a full run. Reverting the workflow file
rolls everything back.

## Progress
### Phase 1: The decision and the workflow
#### Automated
- [x] 1.1 Decision and workflow tests green
- [x] 1.2 Run over past commits: merges of #413, #423, #425, #426 and #428 answer yes; the `roadmap-sync` commit fab37b6 answers no
- [x] 1.3 typecheck, lint, unit tests and doctor green
