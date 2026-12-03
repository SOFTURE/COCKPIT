---
change_id: plan-board-drag-between-columns
title: "The owner drags a Board card between Backlog and Next"
status: archived
roadmap_item: BD-1
branch: claude/project-thread-vw4ulx
created: 2026-12-03
updated: 2026-12-03
archived_at: 2026-12-03
---

## Intent
On a pointer device the owner drags a Board card from Backlog to Next (into a chosen place) and back, using the
theme's board part; derived columns (Sent, In progress, Done) refuse a drop; the "Move to…" menu stays for keyboard
and phone.

## Context
> ### BD-1: Drag a card between Backlog and Next
> - **Change ID:** `plan-board-drag-between-columns`
> - **Status:** ready
> - **Outcome:** on a pointer device the owner drags a Board card from Backlog to Next (into a chosen place) and back,
>   using the theme's board part; derived columns refuse a drop; the "Move to…" menu stays for keyboard and phone.
> - **From:** LT-1 of `roadmaps/roadmap-later.md` (promoted by the owner in #267), before that PL-5 of the roadmap
>   plan-board (`foundation/archive/2026-12-03-roadmap.md`).
> - **Prerequisites:** —
> - **Touches (estimate):** `src/plan/plan-board.tsx`, `src/plan/**`, `messages/en.ts`, `messages/pl.ts`,
>   `e2e/plan-picks.spec.ts` (theme-notion is already at 0.50.0).
> - **Size:** S
> - **Tests:** e2e: drag a card from Backlog to the second place in Next, reload, same order; a drop on Sent is refused;
>   the keyboard move announces the target column.
> - **Input:** context/changes/plan-board-drag-between-columns/change.md

Owner input: cockpit issue #267 (2026-12-03) promotes LT-1 to work now. The earlier entry is kept as
`backlog-input.md` next to this file.

Findings gathered while promoting:
- SOFTURE/AI#1631 (the blocker) shipped in theme-notion 0.50.0: a `Board` column takes `sections` (`{ id, label,
  header, items, isOpenInitially? }`, folded by default; a folded section takes no drop), `onMove` carries
  `fromSection` / `toSection`, `applyBoardColumnsMove(columns, move)` applies a move, `renderColumnHeader(columnId)`
  holds a control at the top of a column ("Send to work" in Next), `layout="fill"` shares the row equally from `xl`,
  `hidden` leaves a column out. The changelog says an app drops its own column layout and "Move to…" menu for the
  board; the outcome above keeps the menu for keyboard and phone, so research settles whether the theme's keyboard
  move covers it.
- `package.json` and the lockfile already pin `@softure-ai/theme-notion` 0.50.0 (#264): no bump needed.

## Constraints
- Owns: `src/plan/**`, `messages/en.ts`, `messages/pl.ts` (the `plan` block), `e2e/plan*.spec.ts`.
- The board spec and the test rule of the roadmap plan-board (`foundation/archive/2026-12-03-roadmap.md`, `## Order`)
  bind this change: groups under roadmap headers, folded in Backlog; five columns side by side at 1280 px, tabs below.
- No local drag wiring (dnd-kit or the like): the theme's `Board` only (SOFTURE packages first).
- COCKPIT writes nothing to a watched repository except cockpit issues (and the owner-picked workflow dispatch).
- Every CI job green before the merge; no release, tag, publish or deploy without the owner's word.

## Notes
- 2026-12-03: implemented on branch `claude/project-thread-vw4ulx` (plan Progress all ticked); the drop-on-a-refusing-
  column gap of the theme's Board filed as SOFTURE/AI#1636.

## Summary
The Board renders theme-notion's `Board`: Backlog and the derived columns hold one folding section per roadmap,
Next one list in the owner's order under "Send to work"; a card's handle drags it from Backlog into a place in Next
(stored with the new order in one transaction), back, or to a new place in Next; Sent, In progress and Done are
read-only. The "Move to…" menu stays. Ships with the next release (`done_code (waiting: release)`).
