---
change_id: bump-softure-packages-2026-12-15
title: "The app runs on the newest @softure-ai packages (2026-12-15)"
status: archived
roadmap_item: null
branch: claude/project-thread-aa96rm
created: 2026-12-15
updated: 2026-12-15
archived_at: 2026-12-15
---

## Intent
Every `@softure-ai/*` package is on its newest published version and no dependency carries a high or critical
advisory, as the package-update routine (`routines/package-updates.md`) describes.

## Context
Seven packages move: `@softure-ai/jobs` 0.1.18 → 0.1.21, `@softure-ai/mcp-access` 0.7.11 → 0.7.12,
`@softure-ai/observability` 0.8.11 → 0.8.14, `@softure-ai/theme-notion` 0.62.0 → 0.63.0, `@softure-ai/deploy`
0.7.16 → 0.7.17, `@softure-ai/skills` 0.44.1 → 0.45.2 and `@softure-ai/testing` 0.8.2 → 0.8.3. The rest are
current (auth 0.2.25, charts 0.6.0, core 0.2.11, db 0.1.19, ops 0.2.6, security 0.2.18, theme-kit 0.1.11,
ui 0.3.12, config 0.3.0). No held packages, no owner steps (`routines.packageUpdates` absent), no open
package-update pull request.

Release notes (SOFTURE/AI package CHANGELOGs), every one "Migrate: nothing":
- jobs 0.1.19 keeps a long job's lease through a held event loop, 0.1.20 adds shared pools (opt-in), 0.1.21 drops
  full zod from the browser hooks. No new migration (the package still ships 0001-0011).
- mcp-access 0.7.12 drops zod from the token manager's client bundle.
- observability 0.8.12 adds opt-in pg query spans, 0.8.14 (= unpublished 0.8.13) opt-in browser page timings.
- theme-notion 0.63.0 adds `UploadSummary` and `actionsPlacement="title-row-always"`, both opt-in; it also brings
  newer Radix UI primitives.
- testing 0.8.3 raises its `@playwright/test` peer to ^1.66.0.
- deploy 0.7.17: `deploy.sh deploy` removes this app's old image tags once the release is live (after the post-up
  hooks), keeping the live and rollback tags, and reports `disk-after`. The change lives in the generated
  `docker/server/deploy.sh`, which the app owns.
- skills 0.45.2 refreshes `.claude/skills/` and the managed block of `AGENTS.md`.

The dependency audit (`doctor --audit`) finds no high or critical advisory.

## Constraints
- No release, tag, publish or deploy: the bump rides the next release the owner orders.
- No change to SOFTURE code; no loosened test, guard or hook.

## Notes
- Research skipped: the release notes, the guard tests and the gates after the install are the whole investigation.
- Frame skipped: the outcome is fixed by the routine.
- Branch: the session may push only to `claude/project-thread-aa96rm`, so the routine's `claude/bump-softure-<date>`
  name is not used.

## Decisions (auto)
- `docker/server/deploy.sh` takes the template change of 0.7.17 as a patch: `init` was rendered with 0.7.16 and
  0.7.17 into scratch folders and their diff applied; every remaining difference to a fresh 0.7.17 render is the
  app's own (no Traefik in this stack). `bash -n` passes.
- Every deploy pin moves to `deploy@0.7.17` (commit `b7cb96553007a2b5a825c50811b0cca9516f5beb`); the guard test's
  tag map gains it.
- `@playwright/test` moves to ^1.66.0 (the peer of testing 0.8.3) and the e2e container image tag follows it
  (`mcr.microsoft.com/playwright:v1.66.0-noble`), as the comment in `ci.yml` asks.
- The context-doctor job's pinned skills version follows the lockfile (guard test `tests/ci/context-doctor-pin.test.ts`
  was red after the install, green after the pin moved).
- The new optional APIs (job pools, pg spans, page timings, UploadSummary) are not adopted here: adoption is a change
  of its own.

## Done
Seven `@softure-ai/*` packages bumped (jobs 0.1.21, mcp-access 0.7.12, observability 0.8.14, theme-notion 0.63.0,
deploy 0.7.17, skills 0.45.2, testing 0.8.3), Playwright 1.66.0 with its e2e image, every deploy pin on
`deploy@0.7.17` and the server script cleaning old image tags after a release. Gates green, doctor exit 0, state
unchanged, no high or critical advisory. No owner step.
