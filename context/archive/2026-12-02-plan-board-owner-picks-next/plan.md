# Plan: plan-board-owner-picks-next

## Approach
A new table `projects.plan_picks` keeps the owner's picks (repository key, roadmap slug, item ID, position, who and
when; unique per item). A pure layer (`src/plan/plan-picks.ts`) judges stale picks; `buildPlanBoard` takes the picks
in the owner's order and fills Next in that order. Server actions (`app/(app)/plan/actions.ts`, over
`src/plan/move-plan-item.ts`) pick, unpick and reorder, each behind `requireUser`. In the UI each card in Backlog and
Next gets a "Move to…" menu (`RowActionsMenu`) and Next becomes one `SortableList` (drag handle, keyboard).

## Decisions (auto)
- Next is one list in the owner's order across projects; each card there names its project and roadmap. Its groups
  (the data shape MCP reads) are consecutive runs of one roadmap, so the order and the shape both hold.
- A pick lands last in Next; a second pick of the same item is a no-op (unique constraint, `ON CONFLICT DO NOTHING`).
- A pick is stale when its project's state reads and the item would not sit in Next even picked (not open any more,
  roadmap gone, promoted, active roadmap). Stale picks are deleted when the board is read; picks of a project whose
  state does not read are kept.
- Picking is checked on the server: the item must be in Backlog of a watched project's stored state.
- Members may pick (`requireUser`), as they may promote; the pick is shared, not per person.
- Reorder sends the full new order of keys; positions are rewritten in one transaction; unknown keys are ignored.
- Next's cards carry their handle, project · roadmap line and menu on a line above the card, so the card keeps the
  narrow column's width at 1280 px (first build put them beside it and the card shrank to a third).
- The menu lists both columns (Backlog, Next) under the label "Move {id} to…"; the column the card is in is off.

## Phase 1: Store and core
- Files: `modules/projects/migrations/0021_create_plan_picks.sql`, `modules/projects/schema.ts`,
  `modules/projects/index.ts`, `modules/projects/plan-picks.ts`, `src/plan/plan-picks.ts`,
  `src/plan/build-plan-board.ts`, `tests/projects/plan-picks.test.ts`, `tests/plan/plan-picks.test.ts`,
  `tests/plan/build-plan-board.test.ts`.
- Mode: TDD.
- Contract: `insertPlanPick(db, pick) -> Result<boolean>`, `deletePlanPick(db, ref) -> Result<boolean>`,
  `reorderPlanPicks(db, refs) -> Result<void>`, `deletePlanPicks(db, refs) -> Result<number>`,
  `findPlanPicks(db) -> Result<PlanPickRow[]>` (by position); `findStalePicks({ projects, reads, picks }) -> keys`;
  `buildPlanBoard({ …, picks: readonly string[] })`.
- Done when: pick, unpick, reorder (first, last, same place), duplicate pick = one row, cascade on repository
  removal, stale picks, promoted pick leaves Next and Next's order are unit-tested and green.

## Phase 2: Actions and UI
- Files: `src/plan/move-plan-item.ts`, `app/(app)/plan/actions.ts`, `src/plan/load-plan-board.ts`,
  `src/plan/plan-board.tsx`, `src/plan/plan-card.tsx`, `src/plan/plan-next-list.tsx`, `app/(app)/plan/page.tsx`,
  `messages/en.ts`, `messages/pl.ts`, `tests/plan/move-plan-item.test.ts`, `tests/plan/plan-board.test.tsx`.
- Mode: test-after.
- Contract: `movePlanItem(deps, { repositoryKey, slug, itemId, to })` refuses an item not in Backlog when picking;
  actions revalidate `/plan`.
- Done when: gates green; view test shows the menu on Backlog and Next cards only and Next as a sortable list.

## Phase 3: e2e and evidence
- Files: `e2e/plan-picks.spec.ts`, `e2e/fake-forge.ts`, `e2e/fixtures.ts`.
- Mode: test-after.
- Done when: the spec moves two items of two projects to Next with the menu, reorders them with the keyboard, reloads
  and sees the same order, moves one back; at 390 px the menu works from the tabs; the spec is green 3 runs in a row
  and the full suite is green; screenshots at 1280 and 390 px, light and dark, looked at and stored.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Store and core

#### Automated
- [x] 1.1 Unit tests for the picks store, stale picks and the board's Next green (`tests/projects/plan-picks.test.ts` 13, `tests/plan/plan-picks.test.ts`; written with the code, not red first) — e1b7c60

### Phase 2: Actions and UI

#### Automated
- [x] 2.1 Gates green: typecheck, lint, test (after merging master a8cfbda: 196 files, 1496/1496) — 85a49f9

### Phase 3: e2e and evidence

#### Automated
- [x] 3.1 `plan-picks.spec.ts` + `plan.spec.ts` + `sign-in.spec.ts` green 3 runs in a row (9/9 each); full e2e suite 154/154 (`npm run build && npx playwright test`) — 77ed30e
- [x] 3.2 Screenshots at 1280 and 390 px, light and dark, looked at: project files `cockpit/evidence/plan-board-owner-picks-next/01..02-*.webp` — 77ed30e
