# Implementation review: dispatch-run-e2e-race

## Findings
- None. The diff matches the plan: the fake forge creates dispatched runs `queued` and moves them only on
  `POST /__runs/…` (`{ "status": "in_progress" }` or `{ "conclusion": … }`); the scan test starts both runs before
  it scans. No assertion was removed or loosened, no retry added.

## Tests
- `npm run e2e` (4 workers): 141 passed locally on c2c3c1e. A scan from any worker now reads the state the test asserts,
  so the outcome no longer depends on scan timing.
