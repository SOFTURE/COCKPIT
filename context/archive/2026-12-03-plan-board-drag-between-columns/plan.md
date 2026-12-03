# Plan: plan-board-drag-between-columns

## Approach
The plan board renders the theme's `Board` (`layout="fill"`, `dragBy="handle"`) instead of its own grid of
`SectionCard` columns. Backlog and the three derived columns hold one section per roadmap group (the group's header
as the section header: project, title, kind chip, progress, roadmap link; folded in Backlog, open elsewhere); Next is
one flat list in the owner's order with "Send to work" in the column header. Sent, In progress and Done are
`disabled` (no lift, no drop); Backlog accepts only cards from Next and Next only cards from Backlog. A pure layer
turns the board into the Board's columns and a drop into one write: a pick into a chosen place in Next, a move back
to Backlog, a reorder of Next, or nothing. The board shows the move at once and goes back with an error when the
write fails. The "Move to…" menu stays on Backlog and Next cards (keyboard and phone).

## Decisions (auto)
- The theme's column look (muted panel, heading, count) replaces the `SectionCard` columns, as the theme's changelog
  asks ("an app drops its own column layout"); five equal columns from 1280 px and the tabs below stay.
- A pick into a place: `movePlanItem` takes the shown Next order after the drop and inserts and reorders in one
  transaction; without an order a pick still lands last (the menu).
- A drop inside Backlog (another place or roadmap section) writes nothing: Backlog follows the roadmaps' order.
- A card dropped back in Backlog is shown in its own roadmap's section (a new section at the end when its roadmap has
  none), whatever section the pointer chose.
- Card ids on the board are pick keys (`projectKey|slug|itemId`); announcements name the item ID.
- Next's empty state stays in its header slot (under "Send to work"); the theme's empty line is hidden in Next only.
- Columns not shown below 1280 px are hidden with CSS by column (literal classes per column), so the keyboard skips them.
- The handle is labelled "Drag {id}" (it now moves between columns, not only reorders).

## Phase 1: Core
- Files: `src/plan/plan-board-layout.ts`, `src/plan/move-plan-item.ts`, `app/(app)/plan/actions.ts`,
  `tests/plan/plan-board-layout.test.ts`, `tests/plan/move-plan-item.test.ts`.
- Mode: TDD.
- Contract: `buildBoardLayout(board) -> { columns: LayoutColumn[], entries: Map<key, { card, group }> }`;
  `getDropWrite(layout, move) -> { kind: "pick", pick, order } | { kind: "unpick", pick } | { kind: "reorder", order }
  | { kind: "none" }`; `applyDrop(layout, move) -> layout`; `movePlanItem(deps, { pick, to, order? })`.
- Done when: unit tests cover every drop (Backlog→Next first/middle/last, Next→Backlog into its own, another and an
  absent section, Next reorder, Backlog→Backlog, refused columns), empty columns, and a pick into the second place
  stored in one transaction (a refused pick stores nothing).

## Phase 2: UI
- Files: `src/plan/plan-board.tsx`, `src/plan/plan-moves.tsx`, `src/plan/plan-card.tsx`, `app/(app)/plan/page.tsx`,
  `messages/en.ts`, `messages/pl.ts`, `tests/plan/plan-board.test.tsx`.
- Mode: test-after.
- Done when: gates green; the view test shows five Board columns with counts, Backlog sections folded and the others
  open, the column shown below 1280 px, Sent/In progress/Done disabled, handle and menu on Backlog and Next cards only,
  Next in the owner's order with "Send to work" above it.

## Phase 3: e2e and evidence
- Files: `e2e/plan-picks.spec.ts`, `e2e/plan-drag.spec.ts` (new, own fixture projects if needed), `e2e/plan.spec.ts`,
  `e2e/plan-send.spec.ts`, `e2e/fixtures.ts`, `e2e/fake-forge.ts`.
- Mode: test-after.
- Done when: a mouse drags a Backlog card to the second place in Next, a reload shows the same order; a card dragged
  over Sent finds it refusing and the drop changes nothing; the keyboard moves a Backlog card to Next and the
  announcement names Next; the menu specs stay green; the plan specs green 3 runs in a row and the full suite green;
  screenshots at 1280 and 390 px, light and dark, looked at and stored.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Core

#### Automated
- [x] 1.1 Unit tests for the board layout, the drop writes and the pick into a place green (`plan-board-layout.test.ts` 13, `move-plan-item.test.ts` 8; the pick-into-a-place tests red first) — 618511b

### Phase 2: UI

#### Automated
- [x] 2.1 Gates green: typecheck, lint, test (207 files, 1625/1625) — 5834c7b

### Phase 3: e2e and evidence

#### Automated
- [x] 3.1 `plan.spec.ts` + `plan-picks.spec.ts` + `plan-send.spec.ts` green 3 runs in a row at 4 workers (8/8 each); full suite 202/205 with `mcp.spec.ts` Board read failing on the old selectors, fixed and `mcp.spec.ts` green 8/8 (`npm run build && npx playwright test`) — b64981f
- [x] 3.2 Screenshots at 1280 and 390 px, light and dark, looked at: project files `cockpit/evidence/plan-board-drag-between-columns/01..05-*.webp` — 655ff21
