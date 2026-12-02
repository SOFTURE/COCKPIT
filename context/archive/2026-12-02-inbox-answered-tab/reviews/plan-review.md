# Plan review: inbox-answered-tab

| # | Severity | Finding | Decision |
| --- | --- | --- | --- |
| 1 | Warning | Moving "Answered, waiting for the project" to the second tab would unmount the row on answer and close its dialog. | Kept on the Inbox tab (change.md Decisions). |
| 2 | Warning | The window must not shrink MCP/CLI answers, which an assistant may need in full. | Applied only on the page; `buildInbox` unchanged. |
| 3 | Suggestion | Time-based e2e for the 7 days needs a server clock the e2e cannot move. | Covered by unit tests on the boundary; e2e covers the tabs. |
| 4 | Suggestion | Two tab bars need distinct accessible names. | `Inbox sections` and `Projects with entries`. |

## Decisions (auto)
- All findings applied. Verdict: ready to implement.
