---
change_id: bump-softure-packages-2026-12-19
title: "The app runs on the newest @softure-ai packages (2026-12-19)"
status: archived
roadmap_item: null
branch: claude/project-thread-zpvhdg
created: 2026-12-19
updated: 2026-12-19
archived_at: 2026-12-19
---

## Intent
Every `@softure-ai/*` package is on its newest published version and no dependency carries a high or critical
advisory, as the package-update routine (`routines/package-updates.md`) describes.

## Context
One package moves: `@softure-ai/observability` 0.8.14 → 0.8.16. The rest are current (auth 0.2.25, charts 0.6.0,
core 0.2.11, db 0.1.19, jobs 0.1.22, mcp-access 0.7.13, ops 0.2.6, security 0.2.18, theme-kit 0.1.11,
theme-notion 0.64.0, ui 0.3.12, config 0.3.0, deploy 0.7.17, skills 0.46.1, testing 0.8.3). No held packages, no
owner steps (`routines.packageUpdates` absent), no open package-update pull request.

Release notes (SOFTURE/AI package CHANGELOG):
- observability 0.8.15: query spans carry `db.response.returned_rows`; new `traceStage` / `traceStageSync`
  helpers. Migrate: nothing.
- observability 0.8.16: Next.js server spans cut `http.target` to its path and set `url.query=REDACTED`.
  Migrate: nothing. The app, its ops files and its dashboards match nothing on the query part of `http.target`.

The dependency audit (`doctor --audit`) finds no high or critical advisory (`npm audit`: 0 vulnerabilities).

## Constraints
- No release, tag, publish or deploy: the bump rides the next release the owner orders.
- No change to SOFTURE code; no loosened test, guard or hook.

## Notes
- Research skipped: the release notes, a search of the repository for `http.target` / `url.query` / `traceStage`
  and the gates after the install are the whole investigation.
- Frame skipped: the outcome is fixed by the routine.
- Branch: the session may push only to `claude/project-thread-zpvhdg`, so the routine's `claude/bump-softure-<date>`
  name is not used.

## Decisions (auto)
- `traceStage` is not adopted here: adoption is a change of its own.

## Done
`@softure-ai/observability` bumped to 0.8.16. Gates green, doctor exit 0, state unchanged, no high or critical
advisory. No owner step.
