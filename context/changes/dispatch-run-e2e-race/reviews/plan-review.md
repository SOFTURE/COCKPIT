# Plan review: dispatch-run-e2e-race

## Findings
- None blocking. Checked: every reader of the fake forge's dispatched runs is in `broadcast-workflow.spec.ts`
  (`grep __runs e2e/`); the Sent tab test counts queued and running alike as running, so its "1 running" holds; the
  scan test's "Running" now follows an explicit start, so a concurrent scan can only show the same state earlier.

## Decisions (auto)
- Keep the "Queued" assertion and fix the fixture (the product's behaviour is right).
