---
change_id: bump-softure-skills-0-55-0
title: "The project runs on @softure-ai/skills 0.55.0"
status: implementing
roadmap_item: null
branch: claude/nice-hypatia-bciy9p
created: 2026-12-28
updated: 2026-12-28
---

## Intent
The project, its installed skills and its CI pins run on `@softure-ai/skills` 0.55.0, as the owner ordered in cockpit
issue #412.

## Context
In 0.55.0 the doctor's `state-written-on-branch` compares the pull request's merge commit with its first parent and
fails when it cannot read that parent. The new `ci-doctor-checkout-depth` fails a `context-doctor` checkout with no
`fetch-depth`, or with 1, when `worktree.cloudState` is `"action"` (this project's setting).

## Constraints
- `context/state.json` stays out of the pull request.
- No release, tag, publish or deploy.

## Notes
- Frame skipped: the outcome is fixed by the cockpit issue.
