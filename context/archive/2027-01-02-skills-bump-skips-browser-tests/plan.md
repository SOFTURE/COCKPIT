# Plan: skills-bump-skips-browser-tests

## Goal
A pull request that changes only the installed skills, their version and `context/` runs no e2e and no deploy dry run, and
its merge still reuses its result.

## Out of scope
Any other file or package, `gates`, `cli-package`, `context-doctor`, and pushes that are not a tested merge.

## Approach
An allow list: free paths, and four files where only the skills' version may differ. It runs as part of the decision CU-1
added to `context-doctor`. First the claim is made true: the stylesheet stops reading those paths.
Rejected: a path filter on the workflow (the required checks would never report); a list of app paths that need the tests
(a path nobody listed would be skipped).

## Phase 1: The rule, the stylesheet and the workflow
Discipline: TDD for the refusals.
- `app/globals.css`: `.claude/`, `AGENTS.md` and `context/` are no Tailwind sources.
- `scripts/ci-scope/is-skills-only-change.ts`: the rule, pure over the changed files and their contents.
- `scripts/ci-scope/report-ci-scope.ts`: both decisions, one step (was `report-tested-merge.ts`).
- `scripts/ci-scope/find-tested-merge.ts`: jobs the pull request may have skipped.
- `.github/workflows/ci.yml`: the second output and the condition on the two jobs. `README.md`: what runs when.
- Done when (automated): a test for every refusal; the rule replayed over past merges names each one correctly; a build
  without the probe classes; every CI job, the e2e included, green on this pull request.

## Risks and rollback
A runtime change taken for a skills bump. The rule is an allow list and a failure of it means a full run. Reverting the
workflow file rolls the skipping back.

## Progress
### Phase 1: The rule, the stylesheet and the workflow
#### Automated
- [x] 1.1 Rule and workflow tests green
- [x] 1.2 Replay over the last 40 commits of master: skills bumps and `context/` alone answer yes, every other merge names the file that decides
- [x] 1.3 Production build: the probe classes from the three places are gone, no used class left
- [x] 1.4 typecheck, lint, unit tests and doctor green
