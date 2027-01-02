---
change_id: bump-skills-0-58-0
title: "The project runs on @softure-ai/skills 0.58.0"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-296p0v
created: 2027-01-02
updated: 2027-01-02
archived_at: 2027-01-02
---

## Intent
`@softure-ai/skills` is on 0.58.0 everywhere the repository names it, as cockpit issue #424 orders.

## Context
- A handoff `Status:` is no longer read as `done` by accident: a bare `done_code` means `done_code (waiting: release)`,
  any other value is refused and the doctor reports `archive-handoff-status`.
- An empty queued roadmap is removed: the doctor reports `queued-roadmap-empty` and `--fix --write` deletes it.

## Constraints
- No release, tag, publish or deploy: #424 gives no such word.
- Only the skills package moves; the other packages belong to the package-update routine.

## Notes
- Research skipped: the order and a diff of the two published packages are the whole investigation.
- Frame skipped: the outcome is fixed by #424.

## Decisions (auto)
- Step 2 of the order removes nothing: no roadmap is queued, so `doctor --fix --write` made 0 edits and
  `context/state.json` stays as it is (the `roadmap-sync` workflow owns it, `cloudState: "action"`).
- Step 3 of the order changes nothing: there is no active roadmap, no archived handoff carries a bare `done_code`, and
  every row of the last roadmap went out with its release (v2026.12.22-3).

## Done
`@softure-ai/skills` 0.58.0 with both pins and the refreshed rules. No owner step.
