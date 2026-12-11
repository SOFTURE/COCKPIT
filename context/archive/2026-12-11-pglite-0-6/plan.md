# Plan: pglite-0-6

## Approach
Move `@softure-ai/db` to 0.1.18 and `@electric-sql/pglite` to 0.6.3, keep the local template globalSetup, note in the
README that a pre-0.6 `.data/dev` must be recreated, then run every gate, the e2e and CI.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`, `README.md`.
- Mode: test-after (dependency bump; the unit suite and the e2e exercise every database path on PGlite).
- Done when: the lockfile resolves one `@electric-sql/pglite` 0.6.3 and `@softure-ai/db` 0.1.18; typecheck, lint and
  test are green; build and e2e are green; the doctor exits 0; the pull request's CI (gates, e2e, deploy-dry-run,
  cli-package, context-doctor) is green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 Lockfile resolves `@electric-sql/pglite` 0.6.3 (deduped under `@softure-ai/db` and `drizzle-orm`) and `@softure-ai/db` 0.1.18 (`npm ls`) — 59445f7
- [x] 1.2 Gates green: typecheck, lint (`eslint --max-warnings 0` + language scan), test (226 files, 1791 tests, 116 s) — 59445f7
- [x] 1.3 `npm run build` and the e2e green: 219 passed, 1 skipped (evidence capture, opt-in), 5.6 min — 59445f7
- [x] 1.4 `npx softure-skills doctor` exit 0 (`context/ contract OK`) — 59445f7
- [x] 1.5 Pull request CI green (gates, e2e, deploy-dry-run, cli-package, context-doctor) on 06f87b9: run
  https://github.com/SOFTURE/COCKPIT/actions/runs/48814761100 — 06f87b9
