---
change_id: bump-softure-packages-2026-12-06
title: "The app runs on the newest @softure-ai packages (2026-12-06)"
status: archived
roadmap_item: null
branch: claude/project-thread-2vfyn1
created: 2026-12-06
updated: 2026-12-06
archived_at: 2026-12-06
---

## Intent
Every `@softure-ai/*` package is on its newest published version and no dependency carries a high or critical
advisory, as the package-update routine (`routines/package-updates.md`) describes.

## Context
One package moves: `@softure-ai/testing` 0.8.0 → 0.8.1. The rest are current (auth 0.2.25, charts 0.6.0, core
0.2.11, db 0.1.17, jobs 0.1.16, mcp-access 0.7.11, observability 0.8.10, ops 0.2.6, security 0.2.13, theme-kit
0.1.10, theme-notion 0.54.0, ui 0.3.11, config 0.3.0, deploy 0.7.13, skills 0.44.0). No held packages, no owner
steps (`routines.packageUpdates` absent), no open package-update pull request.

The dependency audit (`doctor --audit`) finds no high or critical advisory (1 low).

What the release notes ask of this app: testing 0.8.1 is a fix (SOFTURE/AI#1669: `shown()` leaves out only React's
streamed segments, not every `[hidden]` subtree). No upgrade step, no pin outside `package.json`.

## Constraints
- No release, tag, publish or deploy: the bump rides the next release the owner orders.
- No change to SOFTURE code; no loosened test, guard or hook.

## Notes
- Research skipped: the changelog, the gates and the e2e after the install are the whole investigation.
- Frame skipped: the outcome is fixed by the routine.
- Branch: the session may push only to `claude/project-thread-2vfyn1`, so the routine's `claude/bump-softure-<date>`
  name is not used.

## Decisions (auto)
- No new test: the bump changes nothing in the project's code; the full e2e suite exercises the changed `shown()`.

## Done
`@softure-ai/testing` bumped to 0.8.1 (the `shown()` fix). Gates, build and e2e green. No owner step.
