# Research: plan-board-roadmap-cards

## How the Board works today
- `src/plan/place-plan-item.ts` places each roadmap item in one of five columns (`PLAN_COLUMNS`): Backlog, Next,
  Sent, In progress, Done (`done` and `done_code` go to Done).
- `src/plan/build-plan-board.ts` builds the columns: one group per roadmap (project · roadmap) in Backlog, Sent, In
  progress and Done; Next holds the owner's picks in the owner's order (consecutive runs of one roadmap grouped).
- `src/plan/plan-board-layout.ts` turns the board into the theme's `Board` columns: Backlog and the derived columns
  as one section per roadmap group, Next as one flat list. `getDropWrite` turns a card drop into one write (pick into
  a place in Next, put back, reorder); `applyDrop` shows it at once.
- `src/plan/plan-board.tsx` renders the theme's `Board` (`layout="fill"`, `dragBy="handle"`), the roadmap header
  (`RoadmapHeader`: repository, title, kind chip, done/total, eye link), and below 1280 px hides all columns but the
  one in the address. `app/(app)/plan/page.tsx` adds the tabs; `pickTab` falls back to the default column for an
  unknown `?column=`.
- Writes: `app/(app)/plan/actions.ts` (`movePlanItemAction`, `reorderPlanItemsAction`) over
  `src/plan/move-plan-item.ts` (`movePlanItem`: one pick, checked with `isPickable`, insert + reorder in one
  transaction).
- MCP `get_plan_board` (`src/mcp/plan-reads.ts`) answers the same columns, keyed by `PLAN_COLUMNS`.

## The theme's `Board` (theme-notion 0.54.0)
- Sections (`BoardSectionData`: id, label, header, items, isOpenInitially) render as a fold header row followed by
  the cards, with no surface around them: the owner's screenshot shows the blocks blending into one.
- Only cards move (`onMove(BoardMove)`); a section has no drag handle. Moving a whole roadmap would need the app to
  register its own draggables in the theme's `DndContext` and parse the theme's internal droppable ids: a local
  workaround the project rules forbid. Filed SOFTURE/AI#1677 (section card surface, whole-section drag).

## Done column
- Removing `done` from `PLAN_COLUMNS` removes it from the page, the tabs, the MCP answer and the layout; `place` must
  return null for `done`/`done_code` (like `carried`/`dropped`). `waitsForDeploy` (the card's deploy chip) only ever
  showed in Done, so it goes too.
- An old `?column=done` address falls back to the default column through `pickTab`.

## Risks
- e2e `plan.spec.ts` counts the columns and lays out five; `plan-picks.spec.ts` drags cards (BD-1) and must keep
  passing unchanged.
- A roadmap drop picks several items at once: all of them must be pickable, in one transaction, or none is stored.
