# Plan: plan-board-roadmap-cards

## Approach
Three thin phases. First the Board loses its Done column (placement, columns, tabs, MCP answer, the deploy chip that
only showed there). Then the write path for a whole roadmap: a pure layout function turns a roadmap dropped into Next
into its picks and Next's new order, and one server write stores them all or none. Last the theme's section cards and
section drag (SOFTURE/AI#1677) are adopted on the page, with e2e and screenshots.

## Decisions (auto)
- Unlinked change (`roadmap_item: null`): no roadmap is active and two parallel threads of the same owner batch edit
  the project; one change carries the owner's three asks for the Board.
- Each roadmap is one card (the theme's section card), the project's name on its first line; no extra project level,
  so the drag unit (a roadmap) and the visual unit are the same.
- Only Backlog → Next moves a whole roadmap; Next stays one ordered list of items (the owner orders Next by item, and
  sends by item), so a roadmap dropped there becomes its items at the drop place. Sent and In progress take nothing.
- Done items leave the board entirely (with `carried`/`dropped`), also from the MCP read: the owner tracks finished
  work elsewhere. `waitsForDeploy` goes, it only showed in Done.
- The section card and the section drag come from the theme, never from app CSS over the theme's internals.

## Phase 1: No Done column (test-after)
- `src/plan/place-plan-item.ts`: `PLAN_COLUMNS` without `done`; `done*` hidden.
- `src/plan/build-plan-board.ts`, `src/plan/plan-card.tsx`, `src/mcp/plan-reads.ts`: no `waitsForDeploy`.
- `app/(app)/plan/page.tsx`, `src/plan/plan-board.tsx`, `messages/*.ts`, `e2e/plan-board.ts`: four columns.

#### Done when
Unit tests and `e2e/plan.spec.ts` show four columns, done items nowhere, `?column=done` showing Backlog.

## Phase 2: A whole roadmap's write (TDD)
- `src/plan/plan-board-layout.ts`: `getRoadmapDropWrite`, `applyRoadmapDrop`.
- `src/plan/move-plan-item.ts`: `pickPlanItems` (all or none, one transaction); `movePlanItem` uses it.
- `app/(app)/plan/actions.ts`: `pickPlanRoadmapAction`; `PlanMoveActions.pickRoadmap`.

#### Done when
Unit tests cover the drop write (places, clamping, refused sections) and the server write (place, last, all or none).

## Phase 3: Roadmap cards and the roadmap drag on the page
- Bump `@softure-ai/theme-notion` to the release that closes SOFTURE/AI#1677.
- `src/plan/plan-board.tsx`: sections as cards; Backlog sections movable into Next; `onMoveSection` → write.
- `e2e/plan-picks.spec.ts`: drag a roadmap by its handle from Backlog into Next; it stays after a reload; Sent refuses.
- Screenshots 1280 and 390, light and dark.

#### Done when
e2e passes; the screenshots show one card per roadmap.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: No Done column

#### Automated
- [x] 1.1 Unit tests: placement hides done, four columns in the board, layout, view and MCP answer — 4d43f4a
- [x] 1.2 e2e `plan.spec.ts`: four columns, no done cards, `?column=done` shows Backlog — 4d43f4a

### Phase 2: A whole roadmap's write

#### Automated
- [x] 2.1 Unit tests: `getRoadmapDropWrite` and `applyRoadmapDrop` — 4d43f4a
- [x] 2.2 Unit tests: `pickPlanItems` places, appends, stores all or none — 4d43f4a

### Phase 3: Roadmap cards and the roadmap drag

#### Automated
- [x] 3.1 Theme bumped to 0.56.0 (SOFTURE/AI#1677 in 0.55.0, #1681 in 0.56.0) — 4271e1b
- [x] 3.2 Unit tests: sections drawn as cards; only Backlog sections movable, only into Next — 063fe56
- [x] 3.3 e2e: a roadmap dragged into Next lands as its items in the place and stays after a reload; Sent refuses (`e2e/plan-picks.spec.ts`, plan specs 9/9 locally) — 4271e1b
- [x] 3.4 Screenshots 1280/390 light/dark inspected: one card per roadmap (project files `cockpit/evidence/plan-board-roadmap-cards/`) — 4271e1b
