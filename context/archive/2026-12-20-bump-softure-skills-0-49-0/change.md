---
change_id: bump-softure-skills-0-49-0
title: "The project runs on @softure-ai/skills 0.49.0"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-s9vxnr
created: 2026-12-20
updated: 2026-12-20
archived_at: 2026-12-20
---

## Intent
The project, its installed skills and its CI pins run on `@softure-ai/skills` 0.49.0, as the owner ordered in
cockpit issue #362.

## Context
0.49.0 makes the doctor, `roadmap-sync` and `wt-roadmap.py done/released` recognise `carried` rows written in older
forms (`carried (XX-1, done …)`, `moved to XX-1`, `-> XX-1`, a bare ID) and settle them with their target, as the
standard `carried (to <roadmap> <ID>, #N)`. The target is looked up in the named roadmap, then live roadmaps, then
archives. New doctor error: `carried-target-unknown`.

The doctor runs in the `context-doctor` job of `.github/workflows/ci.yml` and the sync in
`.github/workflows/roadmap-sync.yml`; both pin the package version, so both pins move with the bump.

## Constraints
- No release, tag, publish or deploy: the bump rides the next release the owner orders.
- No change to SOFTURE code; no loosened test, guard or hook.
- After the bump, `npx softure-skills doctor --fix --write` settles ghost carried rows and refreshes `state.json`;
  a `carried-target-unknown` row is fixed by hand as the message says.

## Notes
- Research skipped: the package diff, the two workflow pins and the doctor run after the install are the whole
  investigation.
- Frame skipped: the outcome is fixed by the cockpit issue.

## Decisions (auto)
- The two workflow pins (`ci.yml` context-doctor, `roadmap-sync.yml`) move to 0.49.0 in the same change.
- Nothing to settle: `doctor --fix --write` applied 0 edits, the doctor reports no `carried-target-unknown` and no
  `carried-target-settled`, and `context/state.json` is unchanged.

## Done
`@softure-ai/skills` bumped to 0.49.0, installer re-run (skills refreshed), CI and roadmap-sync pins moved to 0.49.0.
Gates green, doctor exit 0, `doctor --fix --write` 0 edits, npm audit 0 vulnerabilities. No owner step.
