---
change_id: bump-softure-packages-2026-12-08
title: "The app runs on the newest @softure-ai packages (2026-12-08)"
status: archived
roadmap_item: null
branch: claude/project-thread-tf3t96
created: 2026-12-08
updated: 2026-12-08
archived_at: 2026-12-08
---

## Intent
Every `@softure-ai/*` package is on its newest published version and no dependency carries a high or critical
advisory, as the package-update routine (`routines/package-updates.md`) describes.

## Context
Five packages move: `@softure-ai/observability` 0.8.10 → 0.8.11, `@softure-ai/security` 0.2.13 → 0.2.14,
`@softure-ai/theme-kit` 0.1.10 → 0.1.11, `@softure-ai/theme-notion` 0.56.0 → 0.58.1 and `@softure-ai/testing`
0.8.1 → 0.8.2. The rest are current (auth 0.2.25, charts 0.6.0, core 0.2.11, db 0.1.17, jobs 0.1.16, mcp-access
0.7.11, ops 0.2.6, ui 0.3.11, config 0.3.0, deploy 0.7.13, skills 0.44.1). No held packages, no owner steps
(`routines.packageUpdates` absent), no open package-update pull request.

Release notes (SOFTURE/AI): theme-notion 0.57.0 adds `VoiceRecorder`; 0.58.0 makes `CopyButton` say when the
clipboard refuses, adds an icon-only form and a toast export; 0.58.1 and the patch releases of observability,
security, theme-kit and testing land a third-party dependency group update (SOFTURE/AI#1692, #1694, #1695). No
breaking change, no migration, no upgrade step. The app does not use `CopyButton` or `VoiceRecorder`. No SOFTURE pin
outside `package.json` names these packages' versions.

The dependency audit (`doctor --audit`, `npm audit`) finds no advisory at any level.

## Constraints
- No release, tag, publish or deploy: the bump rides the next release the owner orders.
- No change to SOFTURE code; no loosened test, guard or hook.

## Notes
- Research skipped: the release notes, the guard tests and the gates after the install are the whole investigation.
- Frame skipped: the outcome is fixed by the routine.
- Branch: the session may push only to `claude/project-thread-tf3t96`, so the routine's `claude/bump-softure-<date>`
  name is not used.

## Decisions (auto)
- No new test: the bump changes nothing in the project's code; `context/state.json` regenerates byte-identical.

## Done
Five `@softure-ai/*` packages bumped (observability 0.8.11, security 0.2.14, theme-kit 0.1.11, theme-notion 0.58.1,
testing 0.8.2). Gates green, doctor exit 0, state unchanged, no advisory. No owner step.
