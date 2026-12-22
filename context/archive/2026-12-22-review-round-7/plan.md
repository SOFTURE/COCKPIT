# Plan: review-round-7

## Approach
The smallest fix per finding. A read that failed or was cut short is never stored as "there is none".

## Phase 1: Fixes
Done when: new unit tests fail on `ac248dfe` and pass here; typecheck, lint, unit tests, build and e2e are green.

## Phase 2: Merge
Merged on green CI.

## Progress
### Phase 1: Fixes
#### Automated
- [x] 1.1 The two important findings and the listed minor ones fixed
- [x] 1.2 New unit tests red on `ac248dfe` (12 cases failed there), green here
- [x] 1.3 typecheck, lint, unit tests (1946), build and e2e green: CI run https://github.com/SOFTURE/COCKPIT/actions/runs/51007325011 on `da24bb75`
### Phase 2: Merge
#### Automated
- [x] 2.1 Pull request #369 CI green on every job at `da24bb75` (https://github.com/SOFTURE/COCKPIT/actions/runs/51007325011)
