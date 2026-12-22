---
change_id: bump-softure-skills-0-50-0
title: "The project runs on @softure-ai/skills 0.50.0 and COCKPIT reads state schema version 5"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-x8wz8d
created: 2026-12-22
updated: 2026-12-22
archived_at: 2026-12-22
---

## Intent
The project, its installed skills and its CI pins run on `@softure-ai/skills` 0.50.0, as the owner ordered in
cockpit issue #374, and COCKPIT keeps reading every project that moves to it.

## Context
0.50.0 merges owner steps with the same action (`owner-step-duplicate`), adds `owner step (after release): …`, turns
"merged and waiting for a release" from an `owner_queue` entry into `release_pending`, and writes
`context/state.json` with `schema_version: 5`. See `research.md` for what that means for COCKPIT's reader.

## Constraints
- No release, tag, publish or deploy: the bump rides the next release the owner orders.
- Versions 2 to 4 keep reading as today; version 1 stays too old; an unknown version stays invalid.
- Leaves the files of the open pull request for #370 alone, except `e2e/fake-forge.ts` (one added project) and
  `CHANGELOG.md` (one added line).

## Notes
- Frame skipped: the outcome is fixed by the cockpit issue.

## Decisions (auto)
- The v5 reader is part of this change, not a follow-up: the issue has this repository commit a v5 state, which
  COCKPIT would otherwise read as `state.invalid`.
- The reader keeps `release_pending` and `after_release` but nothing shows them yet: #370 (open pull request) and the
  release-freshness roadmap own those screens.

## Done
`@softure-ai/skills` 0.50.0 installed, installer re-run, CI and roadmap-sync pins moved, `context/state.json` on schema
version 5, and the reader accepts versions 2 to 5. `doctor --fix --write` made 0 edits and no owner step needed the
`after release` form. No owner step.
