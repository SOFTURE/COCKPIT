---
change_id: bump-softure-packages-2026-12-07
title: "The app runs on the newest @softure-ai packages (2026-12-07)"
status: archived
roadmap_item: null
branch: claude/project-thread-ro82rf
created: 2026-12-07
updated: 2026-12-07
archived_at: 2026-12-07
---

## Intent
Every `@softure-ai/*` package is on its newest published version and no dependency carries a high or critical
advisory, as the package-update routine (`routines/package-updates.md`) describes.

## Context
One package moves: `@softure-ai/skills` 0.44.0 → 0.44.1. The rest are current (auth 0.2.25, charts 0.6.0, core
0.2.11, db 0.1.17, jobs 0.1.16, mcp-access 0.7.11, observability 0.8.10, ops 0.2.6, security 0.2.13, theme-kit
0.1.10, theme-notion 0.56.0, ui 0.3.11, config 0.3.0, deploy 0.7.13, testing 0.8.1). No held packages, no owner
steps (`routines.packageUpdates` absent), no open package-update pull request.

The dependency audit (`doctor --audit`, `npm audit`) finds no advisory at any level.

What changed in skills 0.44.1 (diff of the published packages; the release notes repository is out of this
session's reach): `context_state.py` reads a one-line YAML front-matter value through a new `scalar_value()`, so a
quoted value keeps a `#` inside its quotes and an unquoted value is cut only at a `#` preceded by whitespace. No
upgrade step. The pin that moves with it: the `context-doctor` job's `npx --package @softure-ai/skills@<version>` in
`.github/workflows/ci.yml` (guarded by `tests/ci/context-doctor-pin.test.ts`).

## Constraints
- No release, tag, publish or deploy: the bump rides the next release the owner orders.
- No change to SOFTURE code; no loosened test, guard or hook.

## Notes
- Research skipped: the package diff, the guard tests and the gates after the install are the whole investigation.
- Frame skipped: the outcome is fixed by the routine.
- Branch: the session may push only to `claude/project-thread-ro82rf`, so the routine's `claude/bump-softure-<date>`
  name is not used.

## Decisions (auto)
- No new test: the bump changes nothing in the project's code; the existing pin guard test went red on the old CI
  pin and green after moving it, and `context/state.json` regenerates byte-identical.

## Done
`@softure-ai/skills` bumped to 0.44.1 (front-matter `#` parsing fix), managed skills refreshed, CI doctor pin moved.
Gates green, doctor exit 0, state unchanged. No owner step.
