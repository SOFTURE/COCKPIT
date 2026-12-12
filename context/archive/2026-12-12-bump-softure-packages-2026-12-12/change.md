---
change_id: bump-softure-packages-2026-12-12
title: "The app runs on the newest @softure-ai packages (2026-12-12)"
status: archived
roadmap_item: null
branch: claude/project-thread-18ki1f
created: 2026-12-12
updated: 2026-12-12
archived_at: 2026-12-12
---

## Intent
Every `@softure-ai/*` package is on its newest published version and no dependency carries a high or critical
advisory, as the package-update routine (`routines/package-updates.md`) describes.

## Context
Three packages move: `@softure-ai/jobs` 0.1.16 → 0.1.17, `@softure-ai/theme-notion` 0.60.0 → 0.61.0 and
`@softure-ai/ui` 0.3.11 → 0.3.12. The rest are current (auth 0.2.25, charts 0.6.0, core 0.2.11, db 0.1.19,
mcp-access 0.7.11, observability 0.8.11, ops 0.2.6, security 0.2.18, theme-kit 0.1.11, config 0.3.0, deploy 0.7.15,
skills 0.44.1, testing 0.8.2). No held packages, no owner steps (`routines.packageUpdates` absent), no open
package-update pull request.

Release notes (SOFTURE/AI, package CHANGELOGs): jobs 0.1.17 adds `getJobs(ctx, ids)` (many jobs in one query);
theme-notion 0.61.0 adds `DialogContent size="full"`; ui 0.3.12 lets `LaunchScreen`, `TopLoadingBar` and
`RouteLoading` take `nonce`. Every entry says "Migrate: nothing"; jobs brings no new migration file. No SOFTURE pin
outside `package.json` names these packages' versions.

The dependency audit (`doctor --audit`, `npm audit`) finds no advisory at any level.

## Constraints
- No release, tag, publish or deploy: the bump rides the next release the owner orders.
- No change to SOFTURE code; no loosened test, guard or hook.

## Notes
- Research skipped: the release notes, the guard tests and the gates after the install are the whole investigation.
- Frame skipped: the outcome is fixed by the routine.
- Branch: the session may push only to `claude/project-thread-18ki1f`, so the routine's `claude/bump-softure-<date>`
  name is not used.

## Decisions (auto)
- No new test: the bump changes nothing in the project's code; `context/state.json` regenerates byte-identical.
- The new optional APIs (`getJobs`, `size="full"`, `nonce` on ui loading states) are not adopted here: adoption is a
  change of its own.

## Done
Three `@softure-ai/*` packages bumped (jobs 0.1.17, theme-notion 0.61.0, ui 0.3.12). Gates green, doctor exit 0,
state unchanged, no advisory. No owner step.
