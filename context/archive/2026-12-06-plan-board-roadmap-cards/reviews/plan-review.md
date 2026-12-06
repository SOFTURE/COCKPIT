# Plan review: plan-board-roadmap-cards

Reviewed against change.md, research.md and the code (autonomous mode: findings decided, not asked).

| # | Severity | Finding | Decision |
|---|---|---|---|
| 1 | Warning | Removing `done` from `PLAN_COLUMNS` changes the MCP `get_plan_board` answer (no `done` column). | Accepted: the tool's description says done items are left out; MCP tests updated in phase 1. |
| 2 | Warning | A roadmap drop must not store some picks when one item is no longer in Backlog (scan in between). | Accepted: `pickPlanItems` checks all first and inserts in one transaction; unit test for all-or-none. |
| 3 | Suggestion | A roadmap header drag could be wired in the app over the theme's DnD context. | Rejected: local workaround of a theme gap; SOFTURE/AI#1677 filed. |
| 4 | Warning | Phase 3 depends on a theme release; phases 1-2 must ship nothing half-done on the page. | Accepted: `pickRoadmap` is wired but only called from the theme's section drop in phase 3. |
| 5 | Suggestion | e2e for the roadmap drag must use the shared drag helpers and `shown()`, no sleeps. | Accepted: phase 3 reuses `e2e/plan-board.ts` helpers of BD-1. |

Verdict: approved with the fixes above.
