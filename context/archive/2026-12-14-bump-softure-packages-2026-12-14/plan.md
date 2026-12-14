# Plan: bump-softure-packages-2026-12-14

## Approach
Install the three packages that moved together, move every deploy pin to `deploy@0.7.16`, regenerate the state, and
run every gate, the doctor and the audit.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`, `.github/workflows/deploy.yml`, `.github/workflows/release.yml`,
  `Dockerfile`, `docker/prod/docker-compose.yml`, `docker/prod/hooks/lib.sh`, `docker/server/deploy.sh`,
  `tests/deploy/production-stack.test.ts`.
- Mode: test-after (the existing guard test proves the pins).
- Done when: the lockfile resolves the newest published versions; the deploy guard test is red after the install and
  green after the pins move; typecheck, lint and test are green; the doctor exits 0 and the sweep has no incomplete
  entry; the audit finds no high or critical advisory; the pull request's CI is green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 Lockfile resolves jobs 0.1.18, theme-notion 0.62.0, deploy 0.7.16 (each equal to `npm view`)
- [x] 1.2 `npx vitest run tests/deploy`: 1 failed (pins) after the install, 23 passed after moving the pins to
  `e5e804c17da1fcabaf2b9af8b0796771ead39379` and the CLI/tools image to 0.7.16
- [x] 1.3 Gates green: typecheck, lint (language scan), test (227 files, 1799 tests)
- [x] 1.4 `npx softure-skills doctor` exit 0; `doctor --sweep`: 0 incomplete; `state` unchanged; `doctor --audit`:
  no high or critical advisory
