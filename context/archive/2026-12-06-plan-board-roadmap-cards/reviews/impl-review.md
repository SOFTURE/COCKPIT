# Implementation review: plan-board-roadmap-cards

Reviewed the diff against plan.md, change.md and the project rules (autonomous mode: findings decided).

| # | Severity | Finding | Decision |
|---|---|---|---|
| 1 | Warning | `onMove` and `onMoveSection` repeated the show-then-save-or-roll-back code. | Fixed: one `showAndSave` helper. |
| 2 | Suggestion | The section drag is wired through the theme only (`sectionsMovable`, `takesSections`, `acceptsSection`), no app CSS over theme internals. | Kept. |
| 3 | Warning | A roadmap drop whose items are no longer all in Backlog must store nothing. | Covered: `pickPlanItems` all-or-none, unit test. |
| 4 | Suggestion | Backlog accepts no roadmap back (`acceptsSection: () => false`); a roadmap goes back item by item with the menu or a drag. | Kept: Next is ordered per item. |
| 5 | Suggestion | e2e for the roadmap drag uses `shown()`, `waitForHydration`, polled reads, no sleeps. | Verified: plan specs 9/9 locally, twice. |

No drift from the plan. Verdict: approved.
