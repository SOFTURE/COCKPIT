# Plan: review-round-6

## Approach
The smallest fix per finding. The forms share one submit helper, which the scheduled task dialog already needed. `wake`
becomes a required option, so leaving it out fails the type check, and two e2e tests expect the fire.

## Phase 1: Fixes
Done when: new unit tests fail on `def4796f` and pass here; typecheck, lint, unit tests, build and e2e are green.

## Phase 2: Merge
Merged on green CI.

## Progress
### Phase 1: Fixes
#### Automated
- [x] 1.1 The four important findings and the listed minor ones fixed
- [x] 1.2 New unit tests red on `def4796f` (7 cases failed there), green here
- [x] 1.3 typecheck, lint, unit tests (1946), build and e2e green: CI run https://github.com/SOFTURE/COCKPIT/actions/runs/51007325011 on `da24bb75`
### Phase 2: Merge
#### Automated
- [x] 2.1 Pull request #369 CI green on every job at `da24bb75` (https://github.com/SOFTURE/COCKPIT/actions/runs/51007325011)
