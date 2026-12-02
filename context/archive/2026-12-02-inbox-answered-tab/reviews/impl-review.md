# Implementation review: inbox-answered-tab

| # | Severity | Finding | Decision |
| --- | --- | --- | --- |
| 1 | Suggestion | `?project=` is ignored on the Answered earlier tab, so a project filter does not follow the owner there. | Kept: the tab is short (one week) and names each answer's project; the project tabs belong to the Inbox tab. |
| 2 | Suggestion | Two e2e screenshots share a prefix with row-facts (`01-inbox`). | Named `01-inbox-tab` / `02-answered-earlier-tab` in the spec. |

Drift from the plan: none. Tests: `tests/inbox/inbox-view.test.ts` (window inside, boundary at exactly 7 days, outside,
empty; view pick; tab links); e2e `e2e/inbox-tabs.spec.ts` (both tabs in order, the settled answer moves to Answered
earlier, counts equal its rows, the Inbox tab counts as the sidebar and the Waiting heading, phone touch targets and no
sideways scroll); `e2e/row-facts.spec.ts` reads the settled answer on its tab. Full e2e 150 passed; vitest 1371 passed.

## Decisions (auto)
- Verdict: approve.
