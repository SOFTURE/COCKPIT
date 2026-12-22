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
- [x] 1.1 The three important findings and the minor ones fixed
- [x] 1.2 New tests red on `f295f5d6` (11 cases failed there), green here
- [ ] 1.3 typecheck, lint, unit tests, build, e2e green
### Phase 2: Merge
#### Automated
- [ ] 2.1 Pull request CI green on every job
