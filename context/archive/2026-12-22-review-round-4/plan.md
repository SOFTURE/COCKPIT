# Plan: review-round-4

## Approach
The smallest fix per finding, each with a test proven red on `f295f5d6`.

## Phase 1: Fixes
Done when: new tests fail on `f295f5d6` and pass here; typecheck, lint, unit tests, build and e2e are green.

## Phase 2: Merge
Merged on green CI, with round 3.

## Progress
### Phase 1: Fixes
#### Automated
- [x] 1.1 The four important findings and the minor ones fixed
- [x] 1.2 New tests red on `f295f5d6` (12 cases failed there), green here
- [x] 1.3 typecheck, lint, unit tests (1912), build and e2e green: CI run https://github.com/SOFTURE/COCKPIT/actions/runs/50998644609 on `9196cef9`
### Phase 2: Merge
#### Automated
- [x] 2.1 Pull request #368 CI green on every job at `9196cef9` (https://github.com/SOFTURE/COCKPIT/actions/runs/50998644609)
