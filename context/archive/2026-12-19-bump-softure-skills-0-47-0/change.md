---
change_id: bump-softure-skills-0-47-0
title: "The project runs on @softure-ai/skills 0.47.0"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-ym746w
created: 2026-12-19
updated: 2026-12-19
archived_at: 2026-12-19
---

## Intent
The project, its installed skills and its CI pins run on `@softure-ai/skills` 0.47.0, as the owner ordered in
cockpit issue #354.

## Context
0.47.0 changes two things this project relies on:
- the roadmap sync settles a roadmap row only when the archived `change.md` has `roadmap_item` equal to the row's
  ID, carries a `## Roadmap handoff` section, and no open folder in `changes/` or `backlog/` has the same id; it no
  longer marks a row done from an old archive with the same change id;
- the doctor has a new error, `change-id-reused`.

The sync runs in `.github/workflows/roadmap-sync.yml` and the doctor in the `context-doctor` job of
`.github/workflows/ci.yml`; both pin the package version with `npx --package`, so both pins move with the bump.

## Constraints
- No release, tag, publish or deploy: the bump rides the next release the owner orders.
- No change to SOFTURE code; no loosened test, guard or hook.
- If the doctor reports `change-id-reused`, the open change gets a unique id (folder, `change_id`, roadmap row).

## Notes
- Research skipped: the package diff, the two workflow pins and the doctor run after the install are the whole
  investigation.
- Frame skipped: the outcome is fixed by the cockpit issue.

## Decisions (auto)
- The two workflow pins (`ci.yml` context-doctor, `roadmap-sync.yml`) move to 0.47.0 in the same change, so the
  fixed sync runs on master after the merge.
- No rename needed: the doctor reports no `change-id-reused` (`context/changes/` holds no open change).

## Done
`@softure-ai/skills` bumped to 0.47.0, installer re-run (skills and rules block refreshed), CI and roadmap-sync pins
moved to 0.47.0. Gates green, doctor exit 0 with no `change-id-reused`, no high or critical advisory. No owner step.
