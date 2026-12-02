---
change_id: plan-board-drag-between-columns
title: "Drag a card between Backlog and Next"
status: new
roadmap_item: PL-5
branch: null
created: 2026-12-02
updated: 2026-12-02
---

## Intent
on a pointer device the owner drags a card from Backlog to Next (into a chosen place) and back, using the theme's board part once it ships; derived columns refuse a drop; the "Move to…" menu stays for keyboard and phone.

## Context
> ### PL-5: Drag a card between Backlog and Next
> - **Change ID:** `plan-board-drag-between-columns`
> - **Status:** blocked (SOFTURE/AI#1607: theme-notion has no part that moves a card between lists)
> - **Outcome:** on a pointer device the owner drags a card from Backlog to Next (into a chosen place) and back, using the
>   theme's board part once it ships; derived columns refuse a drop; the "Move to…" menu stays for keyboard and phone.
> - **Prerequisites:** PL-2
> - **Touches (estimate):** `package.json` (theme bump), `src/plan/plan-board.tsx`, `e2e/plan-picks.spec.ts`.
> - **Size:** S
> - **Tests:** e2e: drag a card from Backlog to the second place in Next, reload, same order; a drop on Sent is refused;
>   the keyboard move announces the target column.
> - **Input:** context/changes/plan-board-drag-between-columns/change.md

Findings gathered while shaping the roadmap plan-board:
- Blocked on SOFTURE/AI#1607 (theme-notion Board part). AGENTS.md: a gap any app would hit is a package issue, never
  a local workaround, so no local dnd-kit wiring.

## Constraints
- Owns (estimate): `package.json` (theme bump), `src/plan/plan-board.tsx`, `e2e/plan-picks.spec.ts`.
- The board spec and the test rule in `context/foundation/roadmap.md` `## Order` bind this change.
- COCKPIT writes nothing to a watched repository except cockpit issues (and the owner-picked workflow dispatch).
- Every CI job green before the merge; no release, tag, publish or deploy (the coordinator runs one batch release).
