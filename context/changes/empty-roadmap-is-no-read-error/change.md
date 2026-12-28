---
change_id: empty-roadmap-is-no-read-error
title: "A roadmap with an empty table is shown as empty, not as a read error"
status: impl_reviewed
roadmap_item: null
branch: claude/nice-hypatia-dboe87
created: 2026-12-28
updated: 2026-12-28
archived_at: null
---

## Intent
A roadmap file whose at-a-glance table has a header and no rows is shown as a valid roadmap without items, and its owner
steps are counted also when all of them are done.

## Context
The owner's cockpit issue SOFTURE/COCKPIT#414. A later roadmap whose items all left it showed "The roadmap file could not
be read" and "Owner steps and decisions 0" over four done steps.

## Constraints
- A file with no table and no item block, or with rows COCKPIT cannot read, keeps its warning.
- No release and no deploy.

## Notes
- Frame skipped: the owner named the symptom and the scope, and the cause is confirmed in the code.

## Decisions (auto)
- The number beside "Owner steps and decisions" counts every step listed, as the one beside "Items" does; the line under
  it says how many are open and how many are done.
