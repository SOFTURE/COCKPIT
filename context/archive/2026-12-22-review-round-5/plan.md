# Plan: review-round-5

## Approach
The smallest fix per finding, with fixtures shaped as the real producers write them.

## Phase 1: Fixes
Done when: new tests fail on `9196cef9` and pass here; typecheck, lint, unit tests, build and e2e are green.

## Phase 2: Merge
Merged on green CI.

## Progress
### Phase 1: Fixes
#### Automated
- [x] 1.1 The seven important findings and the minor ones fixed
- [x] 1.2 New tests red on `9196cef9` (27 cases failed there), green here; the test of finding 7 covers code that works
- [x] 1.3 typecheck, lint, unit tests (1946), build and e2e green: CI run https://github.com/SOFTURE/COCKPIT/actions/runs/51007325011 on `da24bb75`
### Phase 2: Merge
#### Automated
- [x] 2.1 Pull request #369 CI green on every job at `da24bb75` (https://github.com/SOFTURE/COCKPIT/actions/runs/51007325011)
