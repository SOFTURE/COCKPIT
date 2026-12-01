---
change_id: bump-softure-packages-2026-12-01
title: "The app runs on the newest @softure-ai packages (2026-12-01)"
status: archived
roadmap_item: null
branch: claude/project-thread-omd13x
created: 2026-12-01
updated: 2026-12-01
archived_at: 2026-12-01
---

## Intent
Every `@softure-ai/*` package is on its newest published version, as the package-update routine
(`routines/package-updates.md`) describes.

## Context
Six packages move: `@softure-ai/auth` 0.2.24 → 0.2.25, `@softure-ai/mcp-access` 0.7.10 → 0.7.11,
`@softure-ai/security` 0.2.12 → 0.2.13, `@softure-ai/theme-notion` 0.42.0 → 0.43.0, `@softure-ai/testing`
0.6.0 → 0.6.2 and `@softure-ai/skills` 0.41.2 → 0.42.1. The rest are current (core 0.2.11, db 0.1.17, jobs 0.1.15,
mailing 0.3.0, observability 0.8.8, ops 0.2.6, theme-kit 0.1.10, ui 0.3.11, config 0.1.7, deploy 0.7.10). No held
packages, no owner steps (`routines.packageUpdates` absent), no open package-update pull request. The dependency
audit (`doctor --audit`) finds no advisory at any level.

What the release notes ask of this app:
- auth 0.2.25: `findUncheckedPages` in `@softure-ai/auth/testing`, optional; "Migrate: nothing required".
- mcp-access 0.7.11: `serverOptions` may be a function of the identity; "Migrate: nothing".
- security 0.2.13: `createGuardedFetch` and `findHostReach`, additive; "Migrate: nothing".
- theme-notion 0.43.0: `touch-compact` sizes for `Button` and `SelectTrigger`, additive. Dropping the app's
  `size="touch" className="md:h-7 …"` overrides would be an app-wide UI rollout.
- testing 0.6.1/0.6.2: `submitLogin` waits for the login action to finish (SOFTURE/AI#1554, closed); this is the
  package fix the e2e sign-in flake #187 waits for. "Migrate: nothing". It changes one spec's premise:
  `submitLogin` now returns only after the landing page's whole streamed answer. `slow-repository-list.spec.ts`
  signed in landing on Settings, whose answer streams the slow token list, so the sign-in waited the list out and
  the "loading" hint was gone before the spec looked. The spec now signs in on the overview (which reads no list)
  and opens Settings waiting only for the response.
- skills 0.42.1: `npx softure-skills` refreshes `.claude/skills/` and the managed block; `context/state.json` is
  regenerated (`last_release.source` now reads the newest same-day archive). The CI `context-doctor` job pins the
  skills version (guard test `tests/ci/context-doctor-pin.test.ts`), so the pin moves with it.

## Constraints
- No release, tag, publish or deploy: the bump rides the next release the owner orders.
- No change to SOFTURE code; no loosened test, guard or hook.

## Notes
- Research skipped: the six changelogs, the skills release notes, the audit and the gates after the install are the
  whole investigation.
- Frame skipped: the outcome is fixed by the routine.
- Branch: the session may push only to `claude/project-thread-omd13x`, so the routine's `claude/bump-softure-<date>`
  name is not used.

## Decisions (auto)
- The `touch-compact` sizes and `findUncheckedPages` are not adopted here (app-wide rollout = separate roadmap
  items, by the owner's standing order).
- #187 is not closed by this change: the CI `e2e` job of this pull request is its first evidence; closing it is the
  coordinator's call once master stays green.

## Done
Six packages bumped; the project changes are the CI doctor pin the guard test requires and the slow-list spec's
sign-in, adapted to testing 0.6.2. Gates green. No owner
step.
