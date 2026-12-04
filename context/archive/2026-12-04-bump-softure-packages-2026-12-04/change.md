---
change_id: bump-softure-packages-2026-12-04
title: "The app runs on the newest @softure-ai packages (2026-12-04)"
status: archived
roadmap_item: null
branch: claude/project-thread-70ndnx
created: 2026-12-04
updated: 2026-12-04
archived_at: 2026-12-04
---

## Intent
Every `@softure-ai/*` package is on its newest published version and no dependency carries a high or critical
advisory, as the package-update routine (`routines/package-updates.md`) describes.

## Context
Four packages move: `@softure-ai/jobs` 0.1.15 → 0.1.16, `@softure-ai/theme-notion` 0.50.0 → 0.51.0,
`@softure-ai/config` 0.1.9 → 0.2.0 and `@softure-ai/testing` 0.6.2 → 0.7.0. The rest are current (auth 0.2.25,
charts 0.6.0, core 0.2.11, db 0.1.17, mcp-access 0.7.11, observability 0.8.10, ops 0.2.6, security 0.2.13,
theme-kit 0.1.10, ui 0.3.11, deploy 0.7.12, skills 0.43.0). No held packages, no owner steps
(`routines.packageUpdates` absent), no open package-update pull request.

The dependency audit (`doctor --audit`) finds no high or critical advisory.

What the release notes ask of this app:
- jobs 0.1.16: a schedule that runs only on demand (`{ manual: true }`); `ScheduleState.everySeconds` is `null` for
  it. The scan's `off` setting used a weekly period as a stand-in for exactly this (the comment named the missing
  feature), so it moves to the on-demand schedule, and the scan status reads a `null` period as "no interval".
- testing 0.7.0: `test` gains a worker option `isolatedServer` (an options object) and settles server actions before
  a navigation. The app's own `e2e/test.ts` declared an `isolatedServer` boolean option and its own action-settle
  fixture; with the new base the boolean reached the package's server starter and every worker would fail. The app
  drops its own worker server and settle fixture for the package's, as the notes suggest.
- config 0.2.0: the fixtures preset also restricts `test` from `@softure-ai/testing/playwright`. The app does not use
  the preset's `fixtures` option; its own `cockpit/e2e-fixtures` rule already restricts both modules. Nothing to do.
- theme-notion 0.51.0: `ListEntry external`, `TabBar` status marks, `Board` cancels a drop on a refusing column
  (#1636); all additive.

## Constraints
- No release, tag, publish or deploy: the bump rides the next release the owner orders.
- No change to SOFTURE code; no loosened test, guard or hook.

## Notes
- Research skipped: the changelogs, the package sources at the new versions, the audit and the gates after the install
  are the whole investigation.
- Frame skipped: the outcome is fixed by the routine.
- Branch: the session may push only to `claude/project-thread-70ndnx`, so the routine's `claude/bump-softure-<date>`
  name is not used.

## Decisions (auto)
- The new theme parts (`ListEntry external`, `TabBar` status marks) are not adopted here: an app-wide UI rollout goes
  as separate roadmap items, by the owner's standing order.
- The config fixtures preset is not adopted: the app's own rule covers the same imports and more.
- The e2e worker servers listen on `127.0.0.1` (the package's address) instead of `localhost`; each server's
  `APP_ORIGIN` follows its address.

## Done
Four packages bumped. The project adapts the e2e fixture module to the package's `isolatedServer` and settled
actions, and the scan's `off` setting to the on-demand schedule (tests seen red first). Gates and e2e green. No owner
step.
