---
change_id: bump-softure-skills-0-50-1
title: "The project runs on @softure-ai/skills 0.50.1"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-1ece53
created: 2026-12-22
updated: 2026-12-22
archived_at: 2026-12-22
---

## Intent
The project, its installed skills and its CI pins run on `@softure-ai/skills` 0.50.1, as the owner ordered in cockpit
issue #376.

## Context
0.50.1 fixes `wt-main-ci.py`: `workflow_dispatch` runs on a commit count towards its verdict, and a green verdict names
cancelled runs. The issue replaces the 0.50.0 broadcast (#374), whose steps pull request #377 already carries out.

## Constraints
- No release, tag, publish or deploy.
- Builds on #377 and merges after it; never repeats its work.

## Notes
- Frame skipped: the outcome is fixed by the cockpit issue.

## Decisions (auto)
- Branch from the head of #377 instead of superseding it: it is finished, carries the version 5 reader, and only waits
  for CI.

## Done
`@softure-ai/skills` 0.50.1 installed, installer re-run, CI and roadmap-sync pins moved. The doctor made 0 edits and
passes. No owner step.
