# Plan review: plan-send-e2e-already-sent-on-open-board

Verdict: approve (auto).

## Findings
None. The test still proves the PL-3 rule (an item promoted elsewhere while picked is reported as already sent, with no
second issue and no second fire); it no longer depends on no scan running between the promotion and the send. The
send action takes its picks from the dialog, so the open Board sends HL-2 even if a Board read in another spec dropped
the pick meanwhile. `holdScanRefresh` covers both tabs (it routes the context).
