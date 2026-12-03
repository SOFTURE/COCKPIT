# Plan: e2e-stable-by-isolation

## Approach
Remove the race classes at their root instead of spec by spec: every Playwright worker of the `chromium` project
gets its own app server and database (worker fixture in `e2e/test.ts`), the e2e servers start no scheduled scan,
and the browser context settles every in-flight server action before a navigation. Lint rules keep specs on these
fixtures and away from one-shot reads and sleeps. Stress runs before and after prove it.

## Key decisions
- `e2e/test.ts` is the only `test` the specs import (lint rule); it extends `@softure-ai/testing/playwright`.
- Worker fixture `appServer`: port `3110 + parallelIndex`, database `pglite://.data/e2e-worker-<index>`, runs
  `e2e/prepare.ts` then `next start`, waits for `/api/health`, stops the process group at teardown. `baseURL`
  follows it; projects with a `baseURL` of their own keep it.
- `SCAN_INTERVAL_MINUTES=off` drops the scan schedule (documented in README and `.env.example`).
- CI e2e: one run with 4 workers.

## Phase 1: Scheduled scan can be switched off (TDD)
- Files: `src/scan/scan-interval.ts`, `softure.config.ts`, `tests/scan/scan-interval.test.ts`, README, `.env.example`.
- Done when: unit tests for `off`, default, bounds pass; typecheck green.

## Phase 2: Isolated server per worker and settled actions
- Files: `e2e/test.ts`, `e2e/app-server.ts`, `e2e/server-env.ts`, `playwright.config.ts`, every spec and helper
  importing `test`, `e2e/cli.spec.ts` (origin from `baseURL`), `eslint.config.mjs`, `.github/workflows/ci.yml`.
- Done when: lint/typecheck green; full suite passes locally with 4 workers.

## Phase 3: Proof
- Done when: after-change stress runs (full suite with 4 workers several times, plus `--repeat-each` on the specs
  that failed in CI) are all green while the same runs on master show failures or are recorded; PR CI green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Scheduled scan can be switched off

#### Automated
- [x] 1.1 `SCAN_INTERVAL_MINUTES=off` drops the scan schedule, with unit tests — c2f305f (`off` keeps a `7d` period, see change.md Decisions; tests/scan/scan-interval.test.ts 5 passed)

### Phase 2: Isolated server per worker and settled actions

#### Automated
- [x] 2.1 Worker fixture starts an app server and database per worker; `baseURL` follows it — bf99120, be661f2
- [x] 2.2 Context fixture settles in-flight server actions before goto, reload, goBack, goForward — bf99120
- [x] 2.3 Specs and helpers take `test` from `e2e/test.ts`; lint rules guard it, one-shot reads and sleeps — bf99120, 7bb24ef, 246a8a4, 4cde39b
- [x] 2.4 CI runs the e2e suite once with 4 workers — bf99120

### Phase 3: Proof

#### Automated
- [x] 3.1 Stress runs before (master) and after recorded; after all green — 4cde39b. Before (master 67db55d, `npm run e2e -- --workers=4`, local 4 cores): 2/2 runs red (3 and 4 failed tests, 12.5-13 min). After: be661f2 3/3 green (7.4-7.7 min); 246a8a4 with one extra busy core 2/3 green (settings hint fixed in 4cde39b), 4cde39b loaded 1/1 and idle 2/2 green (7.4 min, 205 passed)
- [x] 3.2 PR CI green — abb3989 (PR #273, run https://github.com/SOFTURE/COCKPIT/actions/runs/47097536722: gates, e2e 6 min with 4 workers, deploy-dry-run, cli-package, context-doctor and CodeQL green)
