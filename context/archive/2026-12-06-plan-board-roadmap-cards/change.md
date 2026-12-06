---
change_id: plan-board-roadmap-cards
title: "Board: each roadmap a card, a whole roadmap dragged into Next, no Done column"
status: archived
roadmap_item: null
branch: claude/project-thread-o6ln5z
created: 2026-12-06
updated: 2026-12-06
archived_at: 2026-12-06
---

## Intent
On the Board ("Tablica") the owner tells at a glance which block belongs to which project and roadmap, drags a whole
roadmap from Backlog into a place in Next the way a single card moves today, and sees only the states that matter
for planning: Backlog, Next, Sent and In progress. Done leaves the board.

## Context
- The owner's word in the project chat (2026-12-06 09:04Z): the blocks blend into one; group each roadmap's block
  in a card; drag and drop like a single item; the states that matter are backlog, next/sent and in progress; Done
  can go.
- Same batch: merge into master, no release, no deploy.
- The theme's `Board` (0.54.0) draws a section as a bare fold header and moves only cards: SOFTURE/AI#1677 asks for
  section cards and whole-section drags.

## Constraints
- UI fix = shared component, app-wide standard: the section card and the section drag come from the theme's `Board`
  (SOFTURE/AI#1677), never styled or wired from the app.
- The per-card drag (BD-1) and the "Move to…" menu keep working.
- No write outside COCKPIT's own picks; no release, tag, publish or deploy.
- e2e ultra stable: `e2e/test.ts` helpers, waits on what is shown, no sleeps.

## Layout spec
- Four columns from 1280 px side by side, equal width: Backlog, Next, Sent, In progress; below 1280 px the tabs show
  one column (the column in the address); an address naming `done` falls back to Backlog.
- Backlog, Sent and In progress: one card per roadmap (project · roadmap): the repository's name, the roadmap's
  title, its kind chip, done/total and the roadmap link, its items inside the card; folded in Backlog, open elsewhere.
- In Backlog each roadmap card carries a drag handle in its header: dragged into Next it picks every Backlog item of
  that roadmap into the drop place, in the roadmap's order. Sent and In progress take no drop.
- Next stays one list in the owner's order, each card naming its project and roadmap.

## Test requirements
- Unit: placement (done and done_code items are left out), the board's four columns, the roadmap drop's write (every
  Backlog item of the roadmap, Next's order after the drop), the server move of a whole roadmap (all or nothing).
- e2e: four columns and counts; done items absent; a roadmap dragged from Backlog into Next lands as its items in the
  drop place and stays after a reload; a refused drop (Sent) changes nothing.

## Notes
- Research done; frame skipped: the three outcomes are the owner's own words.

## Summary
The Board has four columns (Backlog, Next, Sent, In progress); done items leave it, the MCP read too. Each roadmap is
a card (theme-notion section card, SOFTURE/AI#1677), and a Backlog roadmap is dragged by the handle in its header into
a place in Next, by mouse, touch or keyboard: all its Backlog items are picked there in one write, all or none
(SOFTURE/AI#1681 for the drop into Next's list). Theme-notion 0.56.0.

## Done
Merged into master with the owner's batch; no release, no deploy (owner's order). Rides the next release.
