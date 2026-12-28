---
change_id: bump-softure-skills-0-56-0
title: "The project runs on @softure-ai/skills 0.56.0"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-vfbiul
created: 2026-12-28
updated: 2026-12-28
archived_at: 2026-12-28
---

## Intent
The project, its installed skills and its CI pins run on `@softure-ai/skills` 0.56.0, as the owner ordered in cockpit
issue #416.

## Context
From 0.56.0 `context/changes/` holds only the active roadmap's work in flight and unlinked changes. The doctor fails a
queued roadmap's change found there (`change-outside-active-roadmap`) and a finished one never archived
(`change-not-archived`).

## Constraints
- `context/state.json` stays out of the pull request.
- No doctor baseline: a finding is fixed, not accepted.
- No release, tag, publish or deploy.

## Notes
- Frame skipped: the outcome is fixed by the cockpit issue.

## Done
`@softure-ai/skills` 0.56.0 installed, installer re-run, CI and roadmap-sync pins moved. The new doctor found nothing to
move or archive in the project. The branch does not change `context/state.json`. No owner step.
