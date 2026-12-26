---
change_id: menu-tests-expect-closed-sheet
title: "The menu's e2e tests expect the phone sheet to close on a choice"
status: archived
roadmap_item: null
branch: claude/project-thread-kbb3m7
created: 2026-12-26
updated: 2026-12-26
archived_at: 2026-12-26
---

## Intent
The e2e suite is green on master every time: no test counts on the phone menu staying open after a page is chosen in it.

## Context
Follow-up of `phone-menu-closes-on-choice` (PR #402). Its merge turned master red in run 51889866240.

## Constraints
- Tests only. No retry, longer timeout or skipped test.

## Notes
- Frame skipped: the failing test and its reason are known from the run's log.
- The test edits came before this folder was written, as master was red.

## Done
Both specs wait until the sheet has closed and open the menu again before they read it, through one shared helper. No owner step.
