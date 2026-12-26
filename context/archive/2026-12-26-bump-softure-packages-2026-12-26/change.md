---
change_id: bump-softure-packages-2026-12-26
title: "The app runs on the newest SOFTURE packages, and backups leave out derived rows"
status: archived
roadmap_item: null
branch: claude/bump-softure-2026-12-26
created: 2026-12-26
updated: 2026-12-26
archived_at: 2026-12-26
---

## Intent
Every `@softure-ai/*` package is on its newest version.

## Context
Seven SOFTURE packages move, with lucide and lucide-react (1.95.0 → 1.96.0):

- theme-notion 0.65.0 → 0.67.0: a link inside a window that closes on the click lands on its page again; a docked side panel casts no shadow; new `VideoPlayer` and `StarRating`, not used here.
- ui 0.3.14 → 0.3.17: buttons render short component classes with the same look; a form whose action redirects no
  longer logs an error or flashes the error state.
- core 0.2.12 → 0.2.14, db 0.1.19 → 0.1.21, jobs 0.1.23 → 0.1.26: derived tables are marked in the database so backups
  leave their rows out; jobs adds two empty tables (migration 0013).
- deploy 0.7.27 → 0.7.28: `deploy.sh` leaves the rows of the marked tables out of every dump.
- testing 0.9.0 → 0.10.0: new `/pg` and `/bench` entries, not used here.

`npx softure-skills doctor --audit`: no high or critical advisory.

## Constraints
- No release, tag, publish or deploy: the bump rides the next release the owner orders.

## Notes
- Research skipped: the changelogs, a diff of the deploy templates and a search of the app's windows are the whole
  investigation.
- Frame skipped: the outcome is fixed by the package-update routine.

## Decisions (auto)
- The template diff 0.7.27 → 0.7.28 is applied to `docker/server/deploy.sh` instead of `init --force`, which would
  overwrite the files the app owns. Every other generated file only moves its version.
- No app code and no new test: the phone menu is the app's one window with links, and it stays open on a click, so the
  0.65.0 defect never reached it. A browser probe at 390 px gave the same steps on 0.65.0 and 0.67.0 (link, close, Back).
- That the phone menu stays open over the chosen page is older than this bump and gets an issue of its own.
- Held majors, as before: TypeScript 7 (typescript-eslint 8 does not support it) and @types/node 26 (the runtime is
  Node 22).

## Done
Packages at the versions above. The next release applies the jobs migration 0013 and installs the new `deploy.sh`. No
owner step.
