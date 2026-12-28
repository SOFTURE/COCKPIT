# Plan: empty-roadmap-is-no-read-error

## Goal
A file with an at-a-glance header and no rows opens as an empty roadmap, with no warning and no items from the state, and
its owner steps are listed and counted.

## Out of scope
The state, the overview and the roadmap cards, which never read the file.

## Approach
`parseRoadmap` also says whether the file holds the table with no rows; `buildRoadmapView` falls back only when it does not.
Rejected: treating every file without items as empty, since a file in another shape would lose its warning.

## Phase 1: Fix
Discipline: TDD.
- `src/roadmap/parse-roadmap.ts`: `hasEmptyTable`, true for a header (`ID` … `Status`) and its separator with no row after.
- `src/roadmap/build-roadmap-view.ts`: no fallback when `hasEmptyTable`.
- `src/roadmap/roadmap-view.tsx`, `messages/`: the number counts every step; the hint says how many are open and done.
- Done when (automated): the new tests, one on a file with an empty table and only done steps, fail on master and pass here;
  typecheck, lint and unit tests are green; every CI job is green on the pull request.

## Progress
### Phase 1: Fix
#### Automated
- [x] 1.1 New tests red on the sources of `f3039cc` (6 cases failed there), green here
- [x] 1.2 typecheck, lint and unit tests green (256 files, 2198 tests)
