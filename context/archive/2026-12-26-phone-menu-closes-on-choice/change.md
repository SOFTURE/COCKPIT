---
change_id: phone-menu-closes-on-choice
title: "The phone menu closes when a page is chosen in it"
status: archived
roadmap_item: null
branch: claude/project-thread-kbb3m7
created: 2026-12-26
updated: 2026-12-26
archived_at: 2026-12-26
---

## Intent
On a phone, a link pressed in the menu closes the sheet and shows the chosen page; one Back returns to the page before (#399).

## Context
Found by the package run of 2026-12-26 (PR #398). The same on theme-notion 0.65.0 and 0.67.0.

## Constraints
- One fix for every link of the menu: the Main list and the project groups.
- No release, tag, publish or deploy.

## Notes
- Frame skipped: the issue names the behaviour, its steps and the missing call.
- The first draft of the test and the fix came before this folder was written; plan and review were settled before the commit.

## Done
Every menu link closes the phone's sheet; an e2e test at 390 px covers it. A link to the page already shown closes the menu
too, but the browser then needs a second Back to leave that page: a gap of the theme, filed as SOFTURE/AI#2075. No owner step.
