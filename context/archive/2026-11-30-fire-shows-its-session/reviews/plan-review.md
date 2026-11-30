# Plan review: fire-shows-its-session

Verdict: approve with the fixes below applied to plan.md.

| # | Severity | Finding | Decision |
| --- | --- | --- | --- |
| 1 | Warning | Approach 2 had a garbled sentence about what is logged. | Fixed: the log line names the session id only. |
| 2 | Warning | An item row's right column is asserted by `expectFoldRowColumn` in `e2e/promote.spec.ts`; badges under an item's link must stay inside that column. | Accept: the fires sit in the same action slot, under the link; the e2e keeps its assertion. |
| 3 | Warning | Reading a body without a cap lets an odd answer hold memory. | Accept: a bounded reader (4 KB), then drain. |
| 4 | Suggestion | `later-app` in the e2e has no routine, so Promote records a `no_routine` fire; that is the honest state to show and needs no new fixture. | Accept: assert the "No routine" state there; the session link is asserted where routines fire (`e2e/routines.spec.ts`). |
| 5 | Suggestion | The second provider (`tests/routines/providers/second-provider.test.ts`) returns `{ ok: true, status }`; the new fields are required on success. | Accept: the test provider returns null session fields. |

## Decisions (auto)
- Session fields are required (`string | null`) on success, not optional: one shape for every provider.
