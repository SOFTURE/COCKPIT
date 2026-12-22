# Plan: review-round-8

## Approach
The smallest fix per finding. One extra read tells a missing file from a repository out of reach.

## Phase 1: Fixes
Done when: new unit tests fail on `da24bb75` and pass here; typecheck, lint, unit tests, build and e2e are green.

## Phase 2: Merge
Merged on green CI.

## Progress
### Phase 1: Fixes
#### Automated
- [x] 1.1 The two important findings and the listed minor ones fixed
- [x] 1.2 New unit tests red on `da24bb75` (9 cases failed there), green here; the tests of issue pages and their rate limit cover code that works
- [x] 1.3 typecheck, lint, unit tests (1963), build and e2e green: CI run https://github.com/SOFTURE/COCKPIT/actions/runs/51013215132 on `cf1467f7`
### Phase 2: Merge
#### Automated
- [x] 2.1 Pull request #369 CI green on every job at `cf1467f7` (https://github.com/SOFTURE/COCKPIT/actions/runs/51013215132)
