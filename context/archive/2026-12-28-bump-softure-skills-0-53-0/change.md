---
change_id: bump-softure-skills-0-53-0
title: "The project runs on @softure-ai/skills 0.53.0"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-95vvi6
created: 2026-12-28
updated: 2026-12-28
archived_at: 2026-12-28
---

## Intent
The project, its installed skills and its CI pins run on `@softure-ai/skills` 0.53.0, and `AGENTS.md` carries the new
Performance conventions, as the owner ordered in cockpit issue #407.

## Context
0.53.0 strips HTML comments from the owner texts in `context/state.json` (entry ids stay the same) and adds a
Performance block to the managed rules, with matching requirements in the plan, research, impl-review and roadmap skills.

## Constraints
- No release, tag, publish or deploy.
- The other SOFTURE package bumps belong to pull request #406.

## Notes
- Frame skipped: the outcome is fixed by the cockpit issue.

## Done
`@softure-ai/skills` 0.53.0 installed, installer re-run (Performance block in `AGENTS.md`), CI and roadmap-sync pins
moved. The regenerated `context/state.json` is unchanged. The doctor passes. No owner step.
