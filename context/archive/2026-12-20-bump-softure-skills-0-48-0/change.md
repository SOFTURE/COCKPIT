---
change_id: bump-softure-skills-0-48-0
title: "The project runs on @softure-ai/skills 0.48.0"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-kbdfea
created: 2026-12-20
updated: 2026-12-20
archived_at: 2026-12-20
---

## Intent
The project, its installed skills and its CI pins run on `@softure-ai/skills` 0.48.0, as the owner ordered in
cockpit issue #358.

## Context
0.48.0 settles `carried (to <roadmap> <ID>, #N)` rows together with their target: a done target turns the row into
`done (in <roadmap> <ID>, #N)`, a dropped target into `dropped (target … dropped, #N)` (`wt-roadmap.py done`,
`released` and `roadmap-sync`). `context/state.json` no longer counts carried rows as open work, and the doctor has a
new error, `carried-target-settled`.

The sync runs in `.github/workflows/roadmap-sync.yml` and the doctor in the `context-doctor` job of
`.github/workflows/ci.yml`; both pin the package version with `npx --package`, so both pins move with the bump.

## Constraints
- No release, tag, publish or deploy: the bump rides the next release the owner orders.
- No change to SOFTURE code; no loosened test, guard or hook.
- After the bump, `npx softure-skills doctor --fix --write` settles stale carried rows and refreshes `state.json`;
  a carried row whose target is in no roadmap is pointed at the right item or dropped with a reason; a queued
  roadmap left with no open rows is archived.

## Notes
- Research skipped: the package diff, the two workflow pins and the doctor run after the install are the whole
  investigation.
- Frame skipped: the outcome is fixed by the cockpit issue.

## Decisions (auto)
- The two workflow pins (`ci.yml` context-doctor, `roadmap-sync.yml`) move to 0.48.0 in the same change.
- Nothing to settle: the project has no active or queued roadmap and no `carried (…)` row; `doctor --fix --write`
  applied 0 edits, the doctor reports no `carried-target-settled` and no `queued-roadmap-done`, and
  `context/state.json` is unchanged.

## Done
`@softure-ai/skills` bumped to 0.48.0, installer re-run (skills and rules block refreshed), CI and roadmap-sync pins
moved to 0.48.0. Gates green, doctor exit 0, `doctor --fix --write` 0 edits, no high or critical advisory. No owner
step.
