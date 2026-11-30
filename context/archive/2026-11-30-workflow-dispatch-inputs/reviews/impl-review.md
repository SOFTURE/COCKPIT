# Implementation review: workflow-dispatch-inputs

Reviewed 40e27dd against plan.md, change.md, the roadmap's layout and test rules and the SOFTURE conventions.

| # | Severity | Finding | Decision |
| --- | --- | --- | --- |
| 1 | Warning | The server action read workflow files for any submitted path before `sendBroadcast` checked it; a crafted path with `..` segments would have sent extra GETs. | Fixed before the commit: the action refuses a path that is not `.github/workflows/<file>.yml` first (`workflow_invalid`). |
| 2 | Suggestion | Each dispatch reads the project's file once more (one GET per project and per Retry). | Kept: it makes a Retry follow the file as it is then; reads stay far inside the forge budget. |
| 3 | Suggestion | Where two projects declare one key with different types, the first project's definition holds and the other project may answer 422. | Kept as the plan's decision; the 422 shows on that row with Retry as today. |
| 4 | Suggestion | A theme `Select` cannot hold an empty option, so a `choice` option `""` is not offered. | Recorded in a code comment; such a workflow takes the default by leaving the field. |

Drift from the plan: none. Progress is honest (every item has its evidence). Tests: parser fixtures (scalar, list, map,
each input type, no trigger, invalid YAML, unknown type, instruction stays text), union and validation, the per-project
filter at dispatch, the send-time re-read, the field markup, and the e2e at 1280 and 390 px.

## Decisions (auto)
- No finding blocks the archive. Verdict: approve.
