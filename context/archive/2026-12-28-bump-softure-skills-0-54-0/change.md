---
change_id: bump-softure-skills-0-54-0
title: "The project runs on @softure-ai/skills 0.54.0"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-6ji4c9
created: 2026-12-28
updated: 2026-12-28
archived_at: 2026-12-28
---

## Intent
The project, its installed skills and its CI pins run on `@softure-ai/skills` 0.54.0, as the owner ordered in cockpit
issue #410.

## Context
With `worktree.cloudState: "action"` (this project's setting) 0.54.0 lets only the `roadmap-sync` workflow write
`context/state.json`, on the main branch after each merge. The doctor's new `state-written-on-branch` fails a pull
request that carries the file, and `context_state.py write --staged` writes nothing.

## Constraints
- `context/state.json` stays out of the pull request.
- No release, tag, publish or deploy.

## Notes
- Frame skipped: the outcome is fixed by the cockpit issue.

## Done
`@softure-ai/skills` 0.54.0 installed, installer re-run, CI and roadmap-sync pins moved. The branch does not change
`context/state.json`. The doctor passes, also with `--base origin/master`. No owner step.
