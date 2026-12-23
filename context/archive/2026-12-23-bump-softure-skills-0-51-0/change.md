---
change_id: bump-softure-skills-0-51-0
title: "The project runs on @softure-ai/skills 0.51.0"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-pi4r29
created: 2026-12-23
updated: 2026-12-23
archived_at: 2026-12-23
---

## Intent
The project, its installed skills and its CI pins run on `@softure-ai/skills` 0.51.0, as the owner ordered in cockpit
issue #389.

## Context
0.51.0 dates a release in the project's timezone, checks the shape of `migrations` in `workflow.json`, and drops the
bare `npx softure-skills` from its documents: inside a project the command is `npx --no softure-skills`.

## Constraints
- No release, tag, publish or deploy.

## Notes
- Frame skipped: the outcome is fixed by the cockpit issue.

## Done
`@softure-ai/skills` 0.51.0 installed, installer re-run, CI and roadmap-sync pins moved; the project's texts name
`npx --no softure-skills`. The doctor passes. No owner step.
