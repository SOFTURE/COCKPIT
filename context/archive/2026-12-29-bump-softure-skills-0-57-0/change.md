---
change_id: bump-softure-skills-0-57-0
title: "The project runs on @softure-ai/skills 0.57.0"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-izztem
created: 2026-12-29
updated: 2026-12-29
archived_at: 2026-12-29
---

## Intent
The project, its installed skills and its CI pins run on `@softure-ai/skills` 0.57.0, as the owner ordered in cockpit
issue #418.

## Context
From 0.57.0 an owner entry carried into a queued roadmap is settled at its origin, and the doctor fails a ticked entry
left in a queued roadmap (`queued-roadmap-settled-entry`).

## Constraints
- `context/state.json` stays out of the pull request.
- A baseline only for an entry that cannot be settled by hand.
- No release, tag, publish or deploy.

## Notes
- Frame skipped: the outcome is fixed by the cockpit issue.

## Done
`@softure-ai/skills` 0.57.0 installed, installer re-run, CI and roadmap-sync pins moved. `doctor --fix --write` changed
nothing: the project has no queued roadmap. The branch does not change `context/state.json`. No owner step.
