---
change_id: db-template-setup
title: "@softure-ai/db 0.1.19 template setup"
status: archived
roadmap_item: null
branch: claude/project-thread-9fk6zb
created: 2026-12-11
updated: 2026-12-11
archived_at: 2026-12-11
---

## Intent
The unit test run builds its PGlite template with the package's own `createTemplateSetup` from `@softure-ai/db`
0.1.19, and the local workaround setup from #332 is gone. Closes #341.

## Context
`@softure-ai/db` 0.1.19 ships SOFTURE/AI#1756: `createTemplateSetup(modules, options?)` returns a Vitest `globalSetup`
function that gives the run its template folder (as `@softure-ai/db/testing/global-setup` does) and builds the module
set's template in the main process, before any worker starts. COCKPIT's `tests/support/build-test-template.ts` (second
`globalSetup` entry, #332 / PR #334) does the same with `createTestDatabase`. `tests/support/test-context.ts` calls
`createTestDatabase(config.modules)` with no `app` options, so the setup takes the modules only.

## Constraints
- Owns: `package.json`, `package-lock.json`, `vitest.config.mts`, `tests/support/`.
- No timeout raised. No release, tag, publish or deploy.

## Notes
- Research skipped: the 0.1.19 changelog entry, the `createTemplateSetup` source in `dist/testing.js` and the one
  local caller of `createTestDatabase` are the whole investigation; recorded above.
- Frame skipped: the outcome is fixed by the issue.

## Decisions (auto)
- One setup file `tests/support/test-template-setup.ts` (`export default createTemplateSetup(config.modules)`) replaces
  both entries: it prepares the folder itself, so `@softure-ai/db/testing/global-setup` is no longer listed.
- No `app` option: the tests pass none to `createTestDatabase`, and the template name must match theirs.
- `tests/test-template-ready.test.ts` stays as the guard that the template exists before a file opens a database.

## Done
The unit test run builds its database template with `@softure-ai/db` 0.1.19's `createTemplateSetup`; the local
workaround setup from #332 is gone (issue #341). No owner step; rides the next release.
