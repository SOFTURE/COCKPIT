# Plan: bump-softure-packages-2026-12-15

## Approach
Install the seven packages that moved together, refresh the skills, move every deploy and CI pin, apply the deploy
0.7.17 template change to `docker/server/deploy.sh`, regenerate the state, and run every gate, the doctor and the
audit.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`, `.claude/`, `AGENTS.md`, `.github/workflows/ci.yml`,
  `.github/workflows/deploy.yml`, `.github/workflows/release.yml`, `Dockerfile`, `docker/prod/docker-compose.yml`,
  `docker/prod/hooks/lib.sh`, `docker/server/deploy.sh`, `tests/deploy/production-stack.test.ts`.
- Mode: test-after (the existing guard tests prove the pins).
- Done when: the lockfile resolves the newest published versions; the deploy and context-doctor guard tests are red
  after the install and green after the pins move; typecheck, lint and test are green; the doctor exits 0 and the
  sweep has no incomplete entry; the audit finds no high or critical advisory; the pull request's CI (e2e on
  Playwright 1.66.0 included) is green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 Lockfile resolves jobs 0.1.21, mcp-access 0.7.12, observability 0.8.14, theme-notion 0.63.0, deploy
  0.7.17, skills 0.45.2, testing 0.8.3 (each equal to `npm view`), @playwright/test 1.66.0
- [x] 1.2 `npx vitest run tests/deploy`: 1 failed (pins) after the install, 23 passed after moving the pins to
  `b7cb96553007a2b5a825c50811b0cca9516f5beb` and the CLI/tools image to 0.7.17
- [x] 1.3 `npm test`: `tests/ci/context-doctor-pin.test.ts` failed (0.44.1 vs 0.45.2) after the install, passed
  after the ci.yml pin moved
- [x] 1.4 `docker/server/deploy.sh` carries `clean_up_images` and `disk-after` after the post-up hooks; `bash -n` OK
- [x] 1.5 Gates green: typecheck, lint (language scan), test (227 files, 1799 tests)
- [x] 1.6 `npx softure-skills doctor` exit 0; `doctor --sweep`: 0 incomplete; `state` unchanged; `doctor --audit`:
  no high or critical advisory
