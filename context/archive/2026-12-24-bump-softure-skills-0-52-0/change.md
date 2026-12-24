---
change_id: bump-softure-skills-0-52-0
title: "The project runs on @softure-ai/skills 0.52.0"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-o0cu6e
created: 2026-12-24
updated: 2026-12-24
archived_at: 2026-12-24
---

## Intent
The project, its installed skills and its CI pins run on `@softure-ai/skills` 0.52.0, and `roadmap-sync` and
`context-doctor` run it with `npx --yes --ignore-scripts`, as the owner ordered in cockpit issue #395.

## Context
0.52.0 adds the doctor failure `archive-handoff-missing` (only with `worktree.cloudState: "action"`, which this project
uses) and prints its workflows with the `--ignore-scripts` flag instead of the `npm_config_ignore_scripts` variable.

## Constraints
- No release, tag, publish or deploy.

## Notes
- Frame skipped: the outcome is fixed by the cockpit issue.

## Done
`@softure-ai/skills` 0.52.0 installed, installer re-run, CI and roadmap-sync pins moved to the `--ignore-scripts` form
without the `env:` variable. The doctor passes with no `archive-handoff-missing`. No owner step.
