---
change_id: plan-board-drag-between-columns
title: "Drag a card between Backlog and Next"
status: backlog
roadmap_item: LT-1
branch: null
created: 2026-12-02
updated: 2026-12-03
---

## Intent
on a pointer device the owner drags a card from Backlog to Next (into a chosen place) and back, using the theme's board part once it ships; derived columns refuse a drop; the "Move to…" menu stays for keyboard and phone.

## Context
> ### PL-5: Drag a card between Backlog and Next
> - **Change ID:** `plan-board-drag-between-columns`
> - **Status:** blocked (SOFTURE/AI#1631: theme-notion's Board has no grouped, folding column sections)
> - **Outcome:** on a pointer device the owner drags a card from Backlog to Next (into a chosen place) and back, using the
>   theme's board part once it ships; derived columns refuse a drop; the "Move to…" menu stays for keyboard and phone.
> - **Prerequisites:** PL-2
> - **Touches (estimate):** `package.json` (theme bump), `src/plan/plan-board.tsx`, `e2e/plan-picks.spec.ts`.
> - **Size:** S
> - **Tests:** e2e: drag a card from Backlog to the second place in Next, reload, same order; a drop on Sent is refused;
>   the keyboard move announces the target column.
> - **Input:** context/backlog/roadmap-later/plan-board-drag-between-columns/change.md

Findings gathered while shaping the roadmap plan-board:
- Blocked on SOFTURE/AI#1607 (theme-notion Board part). AGENTS.md: a gap any app would hit is a package issue, never
  a local workaround, so no local dnd-kit wiring.

## Constraints
- Owns (estimate): `package.json` (theme bump), `src/plan/plan-board.tsx`, `e2e/plan-picks.spec.ts`.
- The board spec and the test rule in `context/foundation/roadmap.md` `## Order` bind this change.
- COCKPIT writes nothing to a watched repository except cockpit issues (and the owner-picked workflow dispatch).
- Every CI job green before the merge; no release, tag, publish or deploy (the coordinator runs one batch release).

## Notes
- 2026-12-03: SOFTURE/AI#1607 shipped `Board` in theme-notion 0.46.0 (checked up to 0.49.0). It takes each column as
  one flat list of card ids: no sections inside a column, no slot at the column's top, columns `w-72` in a scroller.
  The board spec binds cards grouped under their roadmap header (folding, folded in Backlog) in every column and
  "Send to work" at the top of Next; adopting the flat `Board` would drop the groups and their fold in all five columns.
  A local wiring (fake header cards, columns per group) is the local workaround the rules forbid. Filed
  SOFTURE/AI#1631 (column sections, a header slot, an equal-width layout); PL-5 stays blocked on it and is carried to
  `roadmaps/roadmap-later.md` at the roadmap's close when it has not shipped. No code changed.
