---
change_id: bump-softure-packages-2026-12-30
title: "The app runs on the newest SOFTURE packages"
status: archived
roadmap_item: null
branch: claude/project-thread-j4rayy
created: 2026-12-30
updated: 2026-12-30
archived_at: 2026-12-30
---

## Intent
Every `@softure-ai/*` package is on its newest version.

## Context
Five SOFTURE packages move; every changelog says "Migrate: nothing" for what the app uses:

- db 0.1.24 → 0.1.25: optional pool settings (`idleTimeoutMillis`, `min`); an invalid `max` is refused. The app passes
  no pool options of its own to `createDatabase`.
- jobs 0.1.27 → 0.1.29: an idle worker round is one SQL statement instead of four per queue; new optional `waitForJob`
  and `whileRunning: "follow-up"`; `waitMs` on the `job run succeeded` line. No migration.
- security 0.2.19 → 0.2.20: `/csp-client` no longer sends zod's core to every page.
- theme-notion 0.68.3 → 0.69.0: the sidebar's labels load when a sidebar first folds; new optional `DeferredToaster`.
  The app already wraps its pages in the theme's own `TooltipProvider`, so its tooltips keep their provider.
- ui 0.3.19 → 0.3.20: client modules are re-exported by name (the same names), so pages ship less unused script.

`npx softure-skills doctor --audit`: no high or critical advisory. The third-party actions are on their newest releases.

## Constraints
- No release, tag, publish or deploy: the bump rides the next release the owner orders.

## Notes
- Research skipped: the changelogs and a file diff of the published packages are the whole investigation.
- Frame skipped: the outcome is fixed by the package-update routine.

## Decisions (auto)
- Held majors, as before: TypeScript 7 and @types/node 26 (the runtime is Node 22); neither is a security bump.
- The new optional APIs are not adopted: nothing in the app needs them, and the routine only bumps.

## Done
Packages at the versions above. No owner step.
