---
change_id: bump-packages-2026-12-22-b
title: "The app runs on the newest packages, and server reports read through a role that can only read"
status: archived
roadmap_item: null
branch: claude/project-thread-17yuz3
created: 2026-12-22
updated: 2026-12-22
archived_at: 2026-12-22
---

## Intent
Every `@softure-ai/*` package and every other dependency is on its newest compatible version, and the files
`softure-deploy init` generated follow `@softure-ai/deploy` 0.7.24.

## Context
Five SOFTURE packages move: deploy 0.7.18 → 0.7.24, mcp-access 0.7.13 → 0.7.14, observability 0.8.17 → 0.8.20,
ops 0.2.6 → 0.2.7, ui 0.3.12 → 0.3.13. Only deploy has a migration: the server script's `report` command reads through
`softure_report`, a role it prepares before each report and refuses when that role can change data; it also refuses a
backslash in the SQL or in an argument. Before, a report read as the app's role, which may write.

Other packages: `@modelcontextprotocol/server` 2.6.0, `next` and `eslint-config-next` 16.5.3, `@electric-sql/pglite`
0.6.4, `lucide` and `lucide-react` 1.95.0, `eslint` 10.17.0, `typescript-eslint` 8.77.0, `globals` 17.15.1, `lefthook`
2.3.3, `tsx` 4.23.16, `vitest` 5.1.2, `@types/node` 22.20.8, `@types/react` 19.3.4.

Held: TypeScript 7 and `@types/node` 26 (majors; the runtime is Node 22).

The first CI run on the updated branch failed one e2e test: a click right after `goto` did nothing. Its page snapshot
matches a page that never got the click, and a probe caught React error #418 rebuilding the whole page about 120 ms
after `load`. This is react/react#37321 (open; the fix is not released): hydration that starts while the browser parses
the streamed HTML can fail on correct HTML. About 1,400 first loads on Next 16.4.5 and as many on 16.5.3 showed no
error on either, so nothing points at the bump; the e2e navigation is fixed here because the pull request ran into it.

## Constraints
- No release, tag, publish or deploy: the bump rides the next release the owner orders.
- The pinned Postgres image stays: the deploy templates name the same image digests in both versions.

## Notes
- Research skipped: the changelogs, a diff of the deploy templates between the two versions and the gates after the
  install are the whole investigation.
- Frame skipped: the outcome is fixed by the package-update routine.
- Archived 2026-12-22: packages bumped, deploy files at 0.7.24.

## Done
Packages at the versions above; the generated deploy files, the workflow pins and the helper image at deploy 0.7.24.
The e2e `goto` and `reload` return only once the page answers a click.
No owner step.
