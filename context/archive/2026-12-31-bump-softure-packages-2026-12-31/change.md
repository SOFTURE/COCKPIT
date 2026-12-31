---
change_id: bump-softure-packages-2026-12-31
title: "The app runs on the newest SOFTURE packages"
status: archived
roadmap_item: null
branch: claude/project-thread-vxzbut
created: 2026-12-31
updated: 2026-12-31
archived_at: 2026-12-31
---

## Intent
Every `@softure-ai/*` package is on its newest version.

## Context
One SOFTURE package moves:

- testing 0.14.1 → 0.14.2 (development only): `startCollectionWatch` in `@softure-ai/testing/bench` writes its file
  synchronously, so its `stop()` no longer throws ENOENT. The app does not import `/bench`; no migration, no step.

`npx softure-skills doctor --audit`: no high or critical advisory. The third-party actions are on their newest releases.

## Constraints
- No release, tag, publish or deploy: the bump rides the next release the owner orders.

## Notes
- Research skipped: the changelog and a file diff of the published package are the whole investigation.
- Frame skipped: the outcome is fixed by the package-update routine.

## Decisions (auto)
- Held majors, as before: TypeScript 7 and @types/node 26 (the runtime is Node 22); neither is a security bump.

## Done
Package at the version above. No owner step.
