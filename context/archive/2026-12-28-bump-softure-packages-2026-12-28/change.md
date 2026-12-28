---
change_id: bump-softure-packages-2026-12-28
title: "The app runs on the newest SOFTURE packages, and idle containers are checked less often"
status: archived
roadmap_item: null
branch: claude/bump-softure-2026-12-28
created: 2026-12-28
updated: 2026-12-28
archived_at: 2026-12-28
---

## Intent
Every `@softure-ai/*` package is on its newest version.

## Context
Eight SOFTURE packages move:

- theme-notion 0.67.0 → 0.68.1: the phone menu closes on a page link by itself, and a link to the page already shown leaves
  no extra history entry (SOFTURE/AI#2075), the gap the change `phone-menu-closes-on-choice` left open.
- deploy 0.7.28 → 0.7.30: health checks run every 2 s only while a container starts, then every 30 s (SOFTURE/AI#2073).
- db 0.1.21 → 0.1.24: statements on one client of a pool run one at a time; new `writeBatch` and joined reads, not used here.
- jobs 0.1.26 → 0.1.27 (`enqueueJobs`), mcp-access 0.7.15 → 0.7.16 (compact server info, telemetry), ops 0.2.7 → 0.2.8
  (steady checks, warm-up), ui 0.3.17 → 0.3.19 and testing 0.10.0 → 0.14.0: new opt-in entries, not used here.

`npx softure-skills doctor --audit`: no high or critical advisory.

## Constraints
- No release, tag, publish or deploy: the bump rides the next release the owner orders.

## Notes
- Research skipped: the changelogs and a diff of the deploy templates are the whole investigation.
- Frame skipped: the outcome is fixed by the package-update routine.

## Decisions (auto)
- The template diff 0.7.28 → 0.7.30 is applied by hand instead of `init --force`, which would overwrite the files the app
  owns. `docker/server/deploy.sh` and the hooks only move their version.
- The app's own `SidebarLink` goes: the theme closes the menu now, as its changelog asks.
- `start_interval` needs Docker Engine 25; the server runs 29 (read-only check).
- Held majors, as before: TypeScript 7 (typescript-eslint 8 supports below 6.1) and @types/node 26 (the runtime is Node 22).

## Done
Packages at the versions above. The next deploy recreates the Postgres container once, because its health check changed. No
owner step.
