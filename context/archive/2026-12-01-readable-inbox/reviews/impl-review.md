# Implementation review: readable-inbox

| # | Severity | Finding | Decision |
| --- | --- | --- | --- |
| 1 | Suggestion | The entry text is still English for an English-language project. | Out of COCKPIT's reach without the projects' fields: SOFTURE/SKILLS#118; the dialog says the text is the project's own words. |
| 2 | Suggestion | A put-off row's dialog does not repeat its issue line. | Kept: the row shows it, the dialog keeps the answer buttons. |

Drift from the plan: none. Tests: summary fixtures, source titles, row markup, the answering e2e specs from the
dialog, Polish dialog headings, 390 px touch targets; screenshots inspected.

## Decisions (auto)
- Verdict: approve.
