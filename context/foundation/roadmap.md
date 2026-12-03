---
project: "COCKPIT"
roadmap: board-drag
version: 1
status: ready
prd_version: 6
updated: 2026-12-03
---

# Roadmap board-drag: the owner drags a Board card between Backlog and Next

> Run-wide orders, read by orchestrators (not parsed):
> - Push main branch: no
> - Archive roadmap: at the end
> - Release: none ordered; the item ends `done_code (waiting: release)` until the owner's word for a release
> - Parallelism: 1 (one item)
> - Owner at the keyboard: none
> - Source: cockpit issue #267 (the owner promoted LT-1 of `roadmaps/roadmap-later.md` to work now, 2026-12-03), not a
>   PRD revision; the board spec of the roadmap plan-board (`foundation/archive/2026-12-03-roadmap.md`, `## Order`,
>   "The board" and "Test rule") binds it

## At a glance

| ID | Change | Outcome | Depends on | Mode | Status |
| --- | --- | --- | --- | --- | --- |
| **BD-1** | `plan-board-drag-between-columns` | the owner drags a Board card between Backlog and "Next" instead of using its menu | — | autonomous | done_code (waiting: release) |

## Order

**Feedback points (no new PRD FR):**
- F-1 (owner, #267, 2026-12-03): promote LT-1 "Drag a card between Backlog and Next" to work now.

**What COCKPIT already has (master 63df31b, 2026-12-03).**
- The Board (`/plan`, `src/plan/**`) with five columns grouped under roadmap headers, the "Move to…" menu and the
  owner's order in Next over the theme's `SortableList` (PL-1..PL-3 of the archived roadmap plan-board).
- theme-notion `^0.50.0` in `package.json` and the lockfile (bumped in #264). Its `Board` takes per-column
  `sections` (a fold with the app's header, folded by default), `renderColumnHeader`, `layout="fill"`, `hidden`
  columns and `applyBoardColumnsMove`: SOFTURE/AI#1631, the blocker LT-1 waited for, shipped in 0.50.0
  (theme-notion `CHANGELOG.md`, 0.50.0).

**Framing.** One item, size S: adopt the theme's `Board` on the plan board so a pointer drags a card between Backlog
and Next; no local drag wiring (SOFTURE packages first).

### Decisions (auto)
- Roadmap slug → `board-drag`, prefix `BD` (free among the archived and queued prefixes).
- LT-1's blocker → settled: theme-notion 0.50.0 ships the column sections, so BD-1 is `ready` with no prerequisite.

### Lanes
| Lane | Chain | Owns | Note |
| --- | --- | --- | --- |
| A | BD-1 | `src/plan/plan-board.tsx`, `src/plan/**`, `messages/en.ts`, `messages/pl.ts`, `e2e/plan-picks.spec.ts` | one item |

## Items

### BD-1: Drag a card between Backlog and Next
- **Change ID:** `plan-board-drag-between-columns`
- **Status:** done_code (waiting: release)
- **Outcome:** on a pointer device the owner drags a Board card from Backlog to Next (into a chosen place) and back,
  using the theme's board part; derived columns refuse a drop; the "Move to…" menu stays for keyboard and phone.
- **From:** LT-1 of `roadmaps/roadmap-later.md` (promoted by the owner in #267), before that PL-5 of the roadmap
  plan-board (`foundation/archive/2026-12-03-roadmap.md`).
- **Prerequisites:** —
- **Touches (estimate):** `src/plan/plan-board.tsx`, `src/plan/**`, `messages/en.ts`, `messages/pl.ts`,
  `e2e/plan-picks.spec.ts` (theme-notion is already at 0.50.0).
- **Size:** S
- **Tests:** e2e: drag a card from Backlog to the second place in Next, reload, same order; a drop on Sent is refused;
  the keyboard move announces the target column.
- **Input:** context/archive/2026-12-03-plan-board-drag-between-columns/change.md

## Done

- BD-1 (2026-12-03): a pointer drags a Board card by its handle from Backlog into a chosen place in Next and back, on
  the theme's `Board`; Sent, In progress and Done refuse a drop; the keyboard moves a card between the columns and the
  announcement names the column; the "Move to…" menu stays. Archive:
  `context/archive/2026-12-03-plan-board-drag-between-columns/`.

## Owner decisions and checks

None yet.
