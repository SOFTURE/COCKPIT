# Plan review: health-in-mcp-answers

| # | Severity | Finding | Decision |
| --- | --- | --- | --- |
| 1 | Warning | Adding health to the shared fixture changes alpha's overview status (an unhealthy project is broken), which other MCP tests assert. | Keep the shared fixture as it is; the health tests build their own overview with `adapterReads`. |
| 2 | Suggestion | Passing the view through means a future field on `HealthView` reaches the assistant unreviewed. | Accepted: the view is the panel's contract; GH-1's source is wanted there. |

## Decisions (auto)
- Finding 1 applied to the plan (fixture untouched, own overview in the health tests). Verdict: ready to implement.
