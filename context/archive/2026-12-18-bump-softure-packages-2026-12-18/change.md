---
change_id: bump-softure-packages-2026-12-18
title: "The app runs on the newest @softure-ai packages (2026-12-18)"
status: archived
roadmap_item: null
branch: claude/project-thread-xd5yxz
created: 2026-12-18
updated: 2026-12-18
archived_at: 2026-12-18
---

## Intent
Every `@softure-ai/*` package is on its newest published version and no dependency carries a high or critical
advisory, as the package-update routine (`routines/package-updates.md`) describes.

## Context
Four packages move: `@softure-ai/jobs` 0.1.21 → 0.1.22, `@softure-ai/mcp-access` 0.7.12 → 0.7.13,
`@softure-ai/theme-notion` 0.63.0 → 0.64.0 and `@softure-ai/skills` 0.46.0 → 0.46.1. The rest are current
(auth 0.2.25, charts 0.6.0, core 0.2.11, db 0.1.19, observability 0.8.14, ops 0.2.6, security 0.2.18,
theme-kit 0.1.11, ui 0.3.12, config 0.3.0, deploy 0.7.17, testing 0.8.3). No held packages, no owner steps
(`routines.packageUpdates` absent), no open package-update pull request.

Release notes (SOFTURE/AI package CHANGELOGs):
- jobs 0.1.22: per-key rate limits and a rolling-window cap; migration 0012 adds `jobs.rate_key`, `rate_gates` and
  `rate_claims` and drops the pacing columns of `queue_state`. Migrate: run the migration (the module runner applies
  it); only paced queues lose their pacing state once. This app declares no `rateLimit` and never reads
  `getJobsOptions`, so nothing else changes.
- mcp-access 0.7.13: optional `serverInfoTool.facts`; the connected apps list is read at the asked `now`.
  Migrate: nothing.
- theme-notion 0.64.0: `DialogContent size="inset"` (opt-in). Migrate: nothing; the app uses no
  `lg:inset-[20%]` workaround to drop.
- skills 0.46.1: the roadmap sync also settles rows of queued roadmaps; refreshes `.claude/skills/`.

The dependency audit (`doctor --audit`) finds no high or critical advisory.

## Constraints
- No release, tag, publish or deploy: the bump rides the next release the owner orders.
- No change to SOFTURE code; no loosened test, guard or hook.

## Notes
- Research skipped: the release notes, the guard tests and the gates after the install are the whole investigation.
- Frame skipped: the outcome is fixed by the routine.
- Branch: the session may push only to `claude/project-thread-xd5yxz`, so the routine's `claude/bump-softure-<date>`
  name is not used.

## Decisions (auto)
- The context-doctor and roadmap-sync jobs' pinned skills version follows the lockfile (guard test
  `tests/ci/context-doctor-pin.test.ts` red after the install, green after the pins moved).
- The new optional APIs (per-key rate limits, server-info facts, inset dialog) are not adopted here: adoption is a
  change of its own.

## Done
Four `@softure-ai/*` packages bumped (jobs 0.1.22, mcp-access 0.7.13, theme-notion 0.64.0, skills 0.46.1), the
CI skills pins on 0.46.1. Gates green, doctor exit 0, state unchanged, no high or critical advisory. No owner step.
