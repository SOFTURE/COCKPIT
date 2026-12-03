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
- [ ] 1.1 `SCAN_INTERVAL_MINUTES=off` drops the scan schedule, with unit tests

### Phase 2: Isolated server per worker and settled actions

#### Automated
- [ ] 2.1 Worker fixture starts an app server and database per worker; `baseURL` follows it
- [ ] 2.2 Context fixture settles in-flight server actions before goto, reload, goBack, goForward
- [ ] 2.3 Specs and helpers take `test` from `e2e/test.ts`; lint rules guard it, one-shot reads and sleeps
- [ ] 2.4 CI runs the e2e suite once with 4 workers

### Phase 3: Proof

#### Automated
- [ ] 3.1 Stress runs before (master) and after recorded; after all green
- [ ] 3.2 PR CI green
