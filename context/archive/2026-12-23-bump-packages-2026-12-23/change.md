---
change_id: bump-packages-2026-12-23
title: "The next release carries the newest packages"
status: archived
roadmap_item: null
branch: claude/project-thread-fxzv42
created: 2026-12-23
updated: 2026-12-23
archived_at: 2026-12-23
---

## Intent
Every package is on its newest compatible version before the release the owner ordered on 2026-12-23.

## Context
`npm outdated` lists four packages. Two move:

- `@softure-ai/deploy` 0.7.24 → 0.7.25: the server script adopts the report role an older deploy created without its mark,
  and refuses an unmarked role that has a password.
- `@softure-ai/testing` 0.8.4 → 0.9.0: every navigation of a test returns an interactive page, so the app's own wait
  (`e2e/wait-until-interactive.ts`, added for react/react#37321) goes.

Held, both majors: TypeScript 7 (`typescript-eslint` 8 supports only TypeScript below 6.1) and `@types/node` 26 (the
runtime is Node 22).

## Constraints
- No test is loosened; `e2e/interactive-navigation.spec.ts` stays as the guard of the behaviour the package now brings.

## Notes
- Research skipped: the two changelogs and a diff of the deploy template between the versions are the whole investigation.
- Frame skipped: the outcome is fixed by the owner's order.
- Archived 2026-12-23: deploy 0.7.25 and testing 0.9.0, deploy files and pins moved with them.

## Done
Packages at the versions above; the server script, the workflow pins and the helper image at deploy 0.7.25; the app's own
navigation wait is gone. No owner step.
