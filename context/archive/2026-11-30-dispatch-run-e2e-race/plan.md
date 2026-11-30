# Plan: dispatch-run-e2e-race

## Approach
1. `e2e/fake-forge.ts`: a dispatched run starts `queued` (as the forge creates it) and changes only when a test moves
   it: `POST /__runs/<owner>/<name>/<id>` with `{ "status": "in_progress" }` starts it, with `{ "conclusion": … }`
   finishes it. A scan from any worker then reads the same state the test expects.
2. `e2e/broadcast-workflow.spec.ts`: the scan test starts both runs before it scans and waits for "Running"; the send
   test keeps asserting "Queued".

## Key decisions
- The fixture, not the assertion, changes: "Queued" right after the send is the specified behaviour (a queued run
  reads as queued, scanned or not).

## Phase 1: Deterministic dispatched runs in the fake forge
- Files: `e2e/fake-forge.ts`, `e2e/broadcast-workflow.spec.ts`.
- Done when: typecheck and lint pass; the full e2e suite passes with `--workers=4` locally and in CI.

## Progress
- [x] Phase 1: deterministic dispatched runs (fake forge + scan test) — c2c3c1e; typecheck + lint clean; `npm run e2e` (--workers=4) 141 passed locally
