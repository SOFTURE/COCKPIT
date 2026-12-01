# Plan review: one-inbox-count

| # | Severity | Finding | Decision |
| --- | --- | --- | --- |
| 1 | Warning | Moving answered rows out of the "Entries waiting for you" list breaks every e2e that finds a row after answering it. | One e2e helper finds an entry row in either list; the specs use it. |
| 2 | Suggestion | The MCP field name `unansweredCount` already means open only. | Kept; it now comes from `countWaitingRows`, same number. |
| 3 | Suggestion | An empty "Waiting" with answered rows shows the empty state above the answered card. | Kept: true and clear; the answered card explains the rest. |

## Decisions (auto)
- All findings applied. Verdict: ready to implement.
