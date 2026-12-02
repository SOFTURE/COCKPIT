---
change_id: plan-board-owner-picks-next
title: "The owner picks what comes next"
status: plan_reviewed
roadmap_item: PL-2
branch: claude/project-thread-xxi150
created: 2026-12-02
updated: 2026-12-02
---

## Intent
each card in Backlog and Next has a "Move to…" menu (Backlog, Next); Next holds the owner's picks in the owner's order, reordered with the theme's `SortableList` (keyboard too). Picks are stored in COCKPIT (a new table: repository key, roadmap slug, item ID, position, who picked it and when; unique per item), shared by every signed-in member, and a pick whose item is no longer open or whose roadmap is gone is dropped when the board is read. A picked item that gets an open promotion or starts moves to its derived column by itself. Server actions check authorization.

## Context
> ### PL-2: The owner picks what comes next
> - **Change ID:** `plan-board-owner-picks-next`
> - **Status:** ready
> - **Outcome:** each card in Backlog and Next has a "Move to…" menu (Backlog, Next); Next holds the owner's picks in the
>   owner's order, reordered with the theme's `SortableList` (keyboard too). Picks are stored in COCKPIT (a new table:
>   repository key, roadmap slug, item ID, position, who picked it and when; unique per item), shared by every signed-in
>   member, and a pick whose item is no longer open or whose roadmap is gone is dropped when the board is read. A picked
>   item that gets an open promotion or starts moves to its derived column by itself. Server actions check authorization.
> - **Prerequisites:** PL-1
> - **Touches (estimate):** the next migration under `modules/projects/migrations`, `modules/projects/*` (picks store),
>   `src/plan/plan-picks.ts`, `src/plan/move-plan-item.ts` (server action), `src/plan/plan-board.tsx`,
>   `messages/en.ts`, `messages/pl.ts`, `tests/plan/*.test.ts`, `e2e/plan-picks.spec.ts`.
> - **Size:** M
> - **Tests:** unit: pick, unpick, reorder (first, last, same place), a second pick of the same item is one row
>   (constraint), stale picks dropped, a promoted pick leaves Next. e2e: move two items of two projects to Next with the
>   menu, reorder them with the keyboard, reload and see the same order, move one back; at 390 the menu works from the
>   tabs.
> - **Input:** context/changes/plan-board-owner-picks-next/change.md

Findings gathered while shaping the roadmap plan-board:
- Owner input: F-2 ("I move the tasks of all projects into the right columns").
- theme-notion 0.45.0 `SortableList` reorders inside one list only (`SortableItem.group` keeps a drag in its group);
  a board part is filed as SOFTURE/AI#1607, so this item moves cards with a menu and reorders Next with `SortableList`.
- Last migration `modules/projects/migrations/0020_drop_digest_and_mailing.sql`.

## Constraints
- Owns (estimate): the next migration under `modules/projects/migrations`, `modules/projects/*` (picks store), `src/plan/plan-picks.ts`, `src/plan/move-plan-item.ts` (server action), `src/plan/plan-board.tsx`, `messages/en.ts`, `messages/pl.ts`, `tests/plan/*.test.ts`, `e2e/plan-picks.spec.ts`.
- The board spec and the test rule in `context/foundation/roadmap.md` `## Order` bind this change.
- COCKPIT writes nothing to a watched repository except cockpit issues (and the owner-picked workflow dispatch).
- Every CI job green before the merge; no release, tag, publish or deploy (the coordinator runs one batch release).
