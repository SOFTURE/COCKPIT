---
change_id: bump-softure-packages-2026-12-02
title: "The app runs on the newest @softure-ai packages (2026-12-02)"
status: archived
roadmap_item: null
branch: claude/project-thread-grqoaz
created: 2026-12-02
updated: 2026-12-02
archived_at: 2026-12-02
---

## Intent
Every `@softure-ai/*` package is on its newest published version and no dependency carries a high or critical
advisory, as the package-update routine (`routines/package-updates.md`) describes.

## Context
Four packages move: `@softure-ai/observability` 0.8.8 → 0.8.9, `@softure-ai/theme-notion` 0.43.0 → 0.45.0,
`@softure-ai/config` 0.1.7 → 0.1.8 and `@softure-ai/deploy` 0.7.10 → 0.7.11. The rest are current (auth 0.2.25,
core 0.2.11, db 0.1.17, jobs 0.1.15, mailing 0.3.0, mcp-access 0.7.11, ops 0.2.6, security 0.2.13, theme-kit 0.1.10,
ui 0.3.11, skills 0.43.0, testing 0.6.2). No held packages, no owner steps (`routines.packageUpdates` absent), no open
package-update pull request.

The dependency audit (`doctor --audit`) finds one critical advisory: `cross-spawn` 7.0.0 - 7.0.6, transitive
(GHSA-ghv9-86vm-4v8m). `npm audit fix` moves it to 7.1.2 within the declared ranges.

What the release notes ask of this app:
- observability 0.8.9: the alert rules live in `ops/grafana/rules.json` with the app's kebab-case name as folder
  UID, and CI runs `npx softure-observability grafana check`. The file is already there with folder `cockpit`; the
  check joins the `gates` job (a step, not a new job, so the required checks stay the same).
- theme-notion 0.44.0/0.45.0: `DetailRow tone`, `DialogHeader sticky`, `TabBar linkComponent`, `PullToRefresh`, all
  additive; "Migration: none" for an app that does not adopt them.
- config 0.1.8: the language gate skips owner fields; "nothing to do".
- deploy 0.7.11: the generated `deploy.yml` gets the `report` job, which this app already has. Every SOFTURE/AI
  `uses:` pin moves to the commit of the `deploy@0.7.11` tag (`2c6a705206b941f7148e6d9780067592d5172137`), and the
  server script's CLI and tools image follow the version (guard `tests/deploy/production-stack.test.ts`).

## Constraints
- No release, tag, publish or deploy: the bump rides the next release the owner orders.
- No change to SOFTURE code; no loosened test, guard or hook.

## Notes
- Research skipped: the changelogs, the template diff of deploy 0.7.10 → 0.7.11, the audit and the gates after the
  install are the whole investigation.
- Frame skipped: the outcome is fixed by the routine.
- Branch: the session may push only to `claude/project-thread-grqoaz`, so the routine's `claude/bump-softure-<date>`
  name is not used.

## Decisions (auto)
- `TabBar linkComponent` (SOFTURE/AI#1575), `DetailRow tone` (#1577) and `DialogHeader sticky` (#1576) are not
  adopted here: an app-wide UI rollout goes as separate roadmap items, by the owner's standing order.
- The Grafana rules check runs as a step of `gates` rather than its own job, so branch protection needs no change.

## Done
Four packages bumped and `cross-spawn` moved past its critical advisory; the project changes are the deploy pins the
guard test requires and the Grafana rules check in CI, each with a guard test seen red first. Gates green. No owner
step.
