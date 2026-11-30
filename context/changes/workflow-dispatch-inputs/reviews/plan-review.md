# Plan review: workflow-dispatch-inputs

Reviewed against change.md, research.md, the roadmap's layout and test rules, and the code on master 42ea4f0.

| # | Severity | Finding | Decision |
| --- | --- | --- | --- |
| 1 | Warning | Inputs sent "only where declared" need each project's definition at dispatch; the stored broadcast keeps one inputs map. | Accepted in the plan: filter in `dispatchHeldSend` from a fresh read; unreadable keeps the stored map (no migration, no clash with WD-3's migration). |
| 2 | Warning | `formatWorkflowInputs`/`parseWorkflowInputs` become unused once the textarea goes; lint (unused exports) would fail. | Remove them with their tests and the `inputErrors` messages. |
| 3 | Suggestion | YAML 1.1 reads `on:` as `true`. | `yaml` parses 1.2; also accept a `true` key. Covered by a fixture. |
| 4 | Suggestion | A boolean `Checkbox` submits nothing when unchecked. | Hidden input carries `true`/`false`. |
| 5 | Warning | A workflow may declare more than 10 inputs; `sendBroadcast` refuses more than 10. | Empty optional inputs are left out; a send over the limit shows the existing `inputs_too_many` message. Recorded, not widened. |

## Decisions (auto)
- All findings applied as listed; no owner question. Verdict: ready to implement.
