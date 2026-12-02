# Plan review: plan-board-in-mcp

Verdict: approve (auto).

- Scope matches `change.md`: one read tool from the same `buildPlanBoard`, project and group filter, markers,
  catalogue and server info. No write to a watched repository.
- Finding (warning, accepted): reading the board through `loadPlanBoard` deletes stale picks; that is COCKPIT's own
  table and the page does the same on every view, so the tool stays a read toward the projects. Recorded in Decisions.
- Finding (warning, accepted): the e2e promote test in `mcp.spec.ts` moves `ledger-v2` to Sent; the board test runs
  before it (serial file) and compares against the page at the same moment, not against fixed columns only.
- Finding (suggestion, accepted): keep every column in the answer even when empty, so an assistant never has to infer
  a missing column.
- Finding (suggestion, accepted): resolve the project before reading the board, so an unknown project costs no read.
- Test gaps checked: empty board, unknown project, invalid project, unknown group, combined filter, hostile outcome
  and roadmap title stay inside the markers.
