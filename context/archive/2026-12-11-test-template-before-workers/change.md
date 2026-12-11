---
change_id: test-template-before-workers
title: "Test database template built before any worker starts"
status: archived
roadmap_item: null
branch: claude/project-thread-703xks
created: 2026-12-11
updated: 2026-12-11
archived_at: 2026-12-11
---

## Intent
The unit test run migrates its PGlite database template once, in the main process, before any test file starts, so no
`beforeEach` pays for a migration and no hook runs near Vitest's 10 s hook budget (issue #332).

## Context
Issue #332: `tests/mcp/broadcast-tool.test.ts` failed once in a pre-push hook with `HookTimeoutError: Hook timed out in
10000ms` on `ctx = await createTestContext()`. `@softure-ai/db/testing/global-setup` only names the run's template
folder; the first test files to open a database find no stored template and each migrates it, at the same time.

## Constraints
- Owns: `vitest.config.mts`, `tests/support/build-test-template.ts`, `tests/test-template-ready.test.ts`.
- No timeout raised to hide the cause. No release, tag, publish or deploy.

## Notes
- Frame skipped: the measurement names the cause (below); there is one fix shape.

## Decisions (auto)
- Build the template in a second `globalSetup` entry with the package's public `createTestDatabase`; the package gap is
  filed as SOFTURE/AI#1756 and the local entry goes away when the package's setup builds templates itself. Without it the
  flake stays until a package release, against the owner's "ultra stable" order.
- `hookTimeout` stays at the default: with the template prebuilt a context costs ≤ 1.4 s under 2x CPU oversubscription.

## Done
The unit test run migrates its database template once in a global setup before any worker starts, so no test hook
migrates it (issue #332; package gap SOFTURE/AI#1756). No owner step.
