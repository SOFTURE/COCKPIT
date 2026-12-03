# Implementation review: e2e-settings-flows-under-budget

Verdict: approved (auto, autonomous mode). Reviewed against plan.md.

| # | Severity | Finding | Decision |
|---|---|---|---|
| 1 | Warning | The picker's first step (two groups and four repositories) took 9.3 s in the second run, at the 10 s mark the plan set. | Fixed in 013eb93: groups and repositories are two steps (plan-review finding 3). |
| 2 | Suggestion | Two order reads (`allInnerTexts`) read once, right after the page or the select opened. | Fixed: both now run inside `toPass` until the rows are there (the suite's rule since PR #229). |
| 3 | Suggestion | `routines.spec.ts` tests this change does not touch reach 9 to 11 s locally under four workers. | Left: in the CI run they stayed under 22 s; a separate change if one comes near the budget. |

No drift from the plan; every check of the old flows is still asserted, in a smaller test. The counts after a
reload are now read on a fresh sign-in to Settings, which is a full page load like the reload was.
