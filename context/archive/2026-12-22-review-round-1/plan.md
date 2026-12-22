# Plan: review-round-1

## Approach
One small fix per finding at the place every caller passes through, each with a test proven red on master's code.

## Phase 1: Fixes
Findings 1 to 9 of `research.md` and the minor ones.
Done when: each new test fails on master's code and passes here; typecheck, lint, unit tests, build and e2e are green.

## Phase 2: Merge
Pull request green on every CI job, merged; master CI green.

## Progress
### Phase 1: Fixes
#### Automated
- [x] 1.1 Findings 1 to 9 and the minor ones fixed, one commit per finding
- [x] 1.2 New tests red on master's code (29 cases failed there), green here
- [x] 1.3 typecheck, lint, unit tests (1874), build and e2e green: CI run https://github.com/SOFTURE/COCKPIT/actions/runs/50991741490 on `05e2384d`; 221 e2e passed locally before the first push
### Phase 2: Merge
#### Automated
- [x] 2.1 Pull request #367 CI green on every job at `05e2384d` (https://github.com/SOFTURE/COCKPIT/actions/runs/50991741490)
