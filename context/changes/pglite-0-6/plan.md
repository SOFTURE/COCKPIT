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
- [ ] 1.1 Lockfile resolves `@electric-sql/pglite` 0.6.3 (deduped under `@softure-ai/db` and `drizzle-orm`) and `@softure-ai/db` 0.1.18 (`npm ls`)
- [ ] 1.2 Gates green: typecheck, lint, test
- [ ] 1.3 `npm run build` and the e2e green
- [ ] 1.4 `npx softure-skills doctor` exit 0
- [ ] 1.5 Pull request CI green (gates, e2e, deploy-dry-run, cli-package, context-doctor)
