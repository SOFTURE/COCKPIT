# Research: plan-board-drag-between-columns

## How the board works today (master f1d9668)
- `app/(app)/plan/page.tsx` renders `PlanBoardView` (`src/plan/plan-board.tsx`, a server component): five
  `SectionCard` columns in a `xl:grid-cols-5` grid, the columns other than the shown one `max-xl:hidden` (the shared
  `PageTabs` above pick it, `?column=`). Each column holds roadmap groups (`FoldRow`, folded in Backlog); Next is one
  `SortableList` (`src/plan/plan-moves.tsx`) in the owner's order, each card with a `SortableHandle` and the
  "Move to…" `RowActionsMenu`; Backlog cards carry the menu only; "Send to work" (`SendPicksControl`) heads Next.
- Writes: `movePlanItemAction` (`{ pick, to }`, a pick lands last: `insertPlanPick` takes `max(position) + 1`) and
  `reorderPlanItemsAction` (the shown Next order, `mergePickOrder` keeps hidden picks' places), both
  `revalidatePath("/plan")`, so the page re-renders with the stored state after every write.
- A card's identity across projects: `getPickKey(toPick(group, card))` = `projectKey|slug|itemId` (item IDs repeat
  across projects).

## theme-notion 0.50.0 `Board` (`node_modules/@softure-ai/theme-notion/src/notion/Board.tsx`)
- `columns`: `{ id, label, items }` or `{ id, label, sections: [{ id, label, header, items, isOpenInitially }] }`,
  plus `accepts(id, fromColumn)`, `disabled` (no lift, no drop), `hidden`. Card ids must be unique on the board.
- `onMove({ id, fromColumn, toColumn, fromIndex, toIndex, fromSection?, toSection? })` on a drop; the order stays
  with the app (`applyBoardColumnsMove` applies it). A drop on a section header (folded too) lands at its end.
- `dragBy="handle"`: a `SortableHandle` inside the card lifts it (mouse after 4 px, touch after the hold delay,
  keyboard Space/Enter, then up/down inside the column and left/right to the next shown column that accepts it).
  Folded sections take no keyboard move. Columns hidden with CSS are skipped by the keyboard.
- Announcements (`pickedUp`, `moved`, `dropped`, `cancelled` and the `...InSection` variants) carry `{item}`,
  `{column}`, `{section}`, `{position}`, `{total}`: the keyboard move names the target column, as the item's test
  asks.
- `renderColumnHeader(columnId)` puts "Send to work" at the top of Next; `layout="fill"` gives five equal columns
  from `xl`, stacked below; `emptyText` is one text for every empty list; a column of sections with no section shows
  nothing (so an empty column is passed as `items: []`).
- The column's look (muted panel, heading, count) and the card's (bordered `li`, dashed slot while dragged) are the
  theme's; `data-slot="board-column"` + `data-column`, `data-slot="board-column-count"`, `data-slot="board-section"`
  + `data-section`, `data-slot="board-section-toggle"` (`aria-expanded`), `data-refusing` on a column that refuses
  the lifted card.
- The keyboard can reach the "Move to…" menu's targets only partly (a folded Backlog section is skipped), and a phone
  shows one column at a time, so the menu stays (the change's outcome).

## Storage
- `modules/projects/plan-picks.ts`: `insertPlanPick` (last), `reorderPlanPicks` (one transaction). A pick into a
  chosen place = insert + reorder of the shown order; both run inside one `db.transaction` (`Queryable` takes the
  transaction; drizzle nests the reorder's own transaction as a savepoint).

## Tests that read the board
- `tests/plan/plan-board.test.tsx` (static markup: columns, counts, folds, menu, Next list, send control).
- `e2e/plan.spec.ts`, `e2e/plan-picks.spec.ts`, `e2e/plan-send.spec.ts` find columns by `region` role (`SectionCard`)
  and `[data-count]`, groups by `[data-roadmap-group]` with `details`/`summary`: these selectors move to the Board's
  `data-slot`s. Other specs do not open `/plan` (`mcp.spec.ts` reads the board over MCP only).

## Risks
- Optimistic order vs the re-render after `revalidatePath`: the board keeps a local copy and resets it when the
  server's order changes (the old `listKey` remount would fold every Backlog section back).
- e2e pointer drags: dnd-kit's MouseSensor needs real pointer moves; `page.mouse` with steps, and waits on the
  board's own state (`data-sorting`, the announcement, the stored order after a reload), never on timeouts.
