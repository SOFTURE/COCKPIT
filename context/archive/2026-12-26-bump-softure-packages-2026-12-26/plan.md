# Plan: bump-softure-packages-2026-12-26

## Approach
Install the packages on their own ranges, move every deploy pin with them, and check on the running app the two
behaviours that could reach it: the phone menu and the marks on the derived tables.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`, `docker/server/deploy.sh`, `Dockerfile`, `docker/prod/docker-compose.yml`,
  `docker/prod/hooks/lib.sh`, `.github/workflows/deploy.yml`, `.github/workflows/release.yml`,
  `tests/deploy/production-stack.test.ts`.
- Mode: test-after.
- Done when: the pin guard is red with the old pins and green with the new ones; the gates and the full e2e are green;
  the pull request merges only with every CI job green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 The lockfile resolves every `@softure-ai/*` package to the newest published version — 052acf0d
- [x] 1.2 The pin guard: red with the 0.7.27 pins, green once every pin names deploy 0.7.28 (3e6d9c3d) — 052acf0d
- [x] 1.3 `npm run migrate` on an empty database applies jobs 0013 and marks its two tables `softure:derived` — 052acf0d
- [x] 1.4 Phone menu at 390 px: link, close and Back give the same steps on theme-notion 0.65.0 and 0.67.0 — 052acf0d
- [x] 1.5 Gates green: typecheck, lint, test (254 files, 2175 tests), build — 052acf0d
- [x] 1.6 Full e2e green with four workers: 236 passed, 1 skipped (the evidence capture) — 052acf0d
- [x] 1.7 `npx softure-skills doctor` exit 0; no high or critical advisory — 052acf0d
