# Implementation review: one-inbox-count

| # | Severity | Finding | Decision |
| --- | --- | --- | --- |
| 1 | Warning | Answering moves the row to the answered list, which remounts it and would close the open details dialog. | `InboxEntryDialog` remembers which entries have their dialog open and reopens it on the new row, so the answer's issue shows where it was sent (covered by the answer e2e). |
| 2 | Suggestion | The MCP and CLI keep the name `unansweredCount`. | Kept: same number, now from `countWaitingRows`. |

Drift from the plan: none. Tests: classification and counts (unit), tabs fail without the fix and pass with it,
overview counts; e2e: sidebar badge, All tab and "Waiting for you" heading agree, answered rows in their own card on the
inbox and the project page; full suite 147 passed.

## Decisions (auto)
- Verdict: approve.
