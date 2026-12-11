# Plan: db-template-setup

## Approach
Raise `@softure-ai/db` to `^0.1.19`, list one `globalSetup` file that exports `createTemplateSetup(config.modules)`,
delete the local workaround, and measure the slowest `createTestContext` under CPU load as in #332.

## Phase 1: Package template setup

- Files: `package.json`, `package-lock.json`, `vitest.config.mts`, `tests/support/test-template-setup.ts` (new),
  `tests/support/build-test-template.ts` (deleted).
- Mode: test-after (the existing guard `tests/test-template-ready.test.ts` covers the behaviour).
- Done when: the lockfile resolves 0.1.19; the guard test passes; under 2x CPU oversubscription the slowest
  `createTestDatabase` call stays well under the 10 s hook budget (about 1.4 s as in #332); gates green; doctor exit 0;
  the pull request's CI green on every job.

## Phase 2: Merge (thread merge path, not tracked in Progress)
- After #340's pull request merges: master merged in, CI green on every job, merge, master CI green on the merge commit.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Package template setup

#### Automated
- [x] 1.1 Lockfile resolves `@softure-ai/db` 0.1.19; one `globalSetup` entry with `createTemplateSetup`; local file deleted
  (`npm ls`: 0.1.19 deduped; guard test and `tests/mcp/broadcast-tool.test.ts` pass, 23 tests) — c71495b
- [x] 1.2 Under 2x CPU oversubscription (4 busy loops on 4 cores), slowest `createTestDatabase` over the full run:
  max 1.60 s, p95 1.14 s, median 0.71 s over 360 calls (#332 after: max 1.36 s; before: 5.3 s); 226 files, 1793 tests
  green under load — c71495b
- [x] 1.3 Gates green: typecheck, lint, test (226 files, 1793 tests) — c71495b
- [x] 1.4 `npx softure-skills doctor` exit 0 (`context/ contract OK`) — c71495b
- [x] 1.5 Pull request CI green (gates, e2e, deploy-dry-run, cli-package, context-doctor) on faa1ae5: run
  https://github.com/SOFTURE/COCKPIT/actions/runs/48833980890 — faa1ae5
