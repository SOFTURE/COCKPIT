---
change_id: bump-softure-packages-2026-12-28-2
title: "Pages load only the theme components they use"
status: archived
roadmap_item: null
branch: claude/project-thread-9z3rfh
created: 2026-12-28
updated: 2026-12-28
archived_at: 2026-12-28
---

## Intent
Every `@softure-ai/*` package is on its newest version.

## Context
One SOFTURE package moves, published after the first bump of the day:

- theme-notion 0.68.1 → 0.68.2: the entry names every export, so a page whose Server Components import from the theme no
  longer sends every client component to the browser (SOFTURE/AI#2123). The names are the same; nothing to migrate.

`npx softure-skills doctor --audit`: no advisory at any level.

## Constraints
- No release, tag, publish or deploy: the bump rides the next release the owner orders.

## Notes
- Research skipped: the changelog and a diff of the two package versions are the whole investigation.
- Frame skipped: the outcome is fixed by the package-update routine.

## Decisions (auto)
- The branch is the session's own, not `claude/bump-softure-2026-12-28`, which the first bump of the day used.
- No new test: the project's code does not change.
- Held majors, as before: TypeScript 7 (typescript-eslint 8 supports below 6.1) and @types/node 26 (the runtime is Node 22).

## Done
theme-notion 0.68.2. Page scripts shrink by 14 to 67 KB gzipped (the overview from 150 KB to 103 KB). No owner step.
