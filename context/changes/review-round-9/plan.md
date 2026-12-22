# Plan: review-round-9

## Approach
Join the quoted lines an order wraps onto before it is read, line by line and once.

## Phase 1: Fixes
Done when: new unit tests fail on `9b9c5b1c` and pass here; typecheck, lint, unit tests, build and e2e are green.

## Phase 2: Merge
Merged on green CI.

## Progress
### Phase 1: Fixes
#### Automated
- [x] 1.1 The important finding and the listed minor ones fixed
- [x] 1.2 New unit tests red on `9b9c5b1c` (8 cases failed there), green here; the tests of the rate limit and of the staging run cover code that works
- [ ] 1.3 typecheck, lint, unit tests, build, e2e green
### Phase 2: Merge
#### Automated
- [ ] 2.1 Pull request CI green on every job
