# Implementation review: plan-send-e2e-already-sent-on-open-board

Verdict: approve (auto).

## Checked
- Drift from plan: none. Only `e2e/plan-send.spec.ts` changed; every assertion of the already-sent test is unchanged.
- The cause is reproduced: with a scan forced between the promotion and the reload, the old test fails exactly as in CI
  (`expectCards(page, "Next", ["MS-1", "HL-2"])`, count 1); the new test passes with the same forced scan, also when a
  fresh Board read in between drops the stale HL-2 pick (the send takes its picks from the open dialog).
- `holdScanRefresh` routes the whole context before sign-in, so neither tab reloads at a scan's end.
- No retry, sleep or longer timeout added. Locally 3 of 3 runs green; the three Board specs together with 4 workers green.

## Findings
None.
