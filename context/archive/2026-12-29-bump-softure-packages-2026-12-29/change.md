---
change_id: bump-softure-packages-2026-12-29
title: "The app runs on the newest SOFTURE packages"
status: archived
roadmap_item: null
branch: claude/project-thread-i22o1n
created: 2026-12-29
updated: 2026-12-29
archived_at: 2026-12-29
---

## Intent
Every `@softure-ai/*` package is on its newest version.

## Context
Two SOFTURE packages move:

- theme-notion 0.68.2 → 0.68.3: only its `lucide-react` range rises to ^1.96.0, the version the app already uses.
- testing 0.14.0 → 0.14.1: `@softure-ai/testing/bench` joins its memory group through a shipped script; the app does not
  use that entry.

`npx softure-skills doctor --audit`: no high or critical advisory. The third-party actions are on their newest releases.

## Constraints
- No release, tag, publish or deploy: the bump rides the next release the owner orders.

## Notes
- Research skipped: the changelogs and a file diff of both published packages are the whole investigation.
- Frame skipped: the outcome is fixed by the package-update routine.

## Decisions (auto)
- Held majors, as before: TypeScript 7 and @types/node 26 (the runtime is Node 22); neither is a security bump.

## Done
Packages at the versions above. No owner step.
