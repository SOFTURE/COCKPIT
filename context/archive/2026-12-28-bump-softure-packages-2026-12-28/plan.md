# Plan: bump-softure-packages-2026-12-28

## Approach
Install the packages, move every deploy pin with them, copy the new health checks from the deploy templates, and drop the
menu link wrapper the theme makes needless.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`, `Dockerfile`, `docker/prod/docker-compose.yml`, `docker/prod/hooks/lib.sh`,
  `docker/server/deploy.sh`, `.github/workflows/deploy.yml`, `.github/workflows/release.yml`, `src/shell/app-sidebar.tsx`,
  `e2e/phone-menu.spec.ts`, `tests/deploy/production-stack.test.ts`, `CHANGELOG.md`.
- Mode: TDD for the menu and the health checks.
- Done when: both tests and the pin guard are red before and green after; the gates and the full e2e are green; the pull
  request merges only with every CI job green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 The lockfile resolves every `@softure-ai/*` package to the newest published version — 997d53cc
- [x] 1.2 The pin guard: red with the 0.7.28 pins, green once every pin names deploy 0.7.30 (006cba6b) — 997d53cc
- [x] 1.3 The health check test: red with the old intervals, green with the new ones — 997d53cc
- [x] 1.4 Phone menu at 390 px, the current page pressed: one Back stays on the page with theme-notion 0.67.0 (red), leaves it with 0.68.1 — 997d53cc
- [x] 1.5 Gates green: typecheck, lint, test (256 files, 2191 tests), build — 997d53cc
- [x] 1.6 Full e2e green with four workers: 239 passed, 1 skipped (the evidence capture) — 997d53cc
- [x] 1.7 `npx softure-skills doctor` exit 0; no high or critical advisory — 997d53cc
