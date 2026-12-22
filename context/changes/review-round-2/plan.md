# Plan: review-round-2

## Approach
The smallest fix per finding, each with a test proven red on the code the reviewers read.

## Phase 1: Fixes
Done when: new tests fail on `1dc0cc50` and pass here; typecheck, lint, unit tests, build and e2e are green.

## Phase 2: Merge
Rounds 1 and 2 merged in one pull request on green CI.

## Progress
### Phase 1: Fixes
#### Automated
- [x] 1.1 The important findings and the cheap minor ones fixed
- [x] 1.2 New tests red on `1dc0cc50` (17 cases failed there), green here
- [ ] 1.3 typecheck, lint, unit tests, build, e2e green
### Phase 2: Merge
#### Automated
- [ ] 2.1 Pull request CI green on every job
