# Plan: bump-packages-2026-12-22-b

## Approach
Install each package on its own range, so the lockfile changes only where a version moves. Three-way merge the deploy
template of 0.7.24 into `docker/server/deploy.sh`, which carries the app's own values, and move every pin with it.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`, `.github/workflows/{deploy,release}.yml`,
  `docker/server/deploy.sh`, `docker/prod/docker-compose.yml` and `docker/prod/hooks/lib.sh` (headers),
  `tests/deploy/production-stack.test.ts`, `tests/deploy/report-role.test.ts`.
- Mode: TDD for the report role (its tests fail on the old script), test-after for the rest.
- Done when: the script differs from the 0.7.24 template by the same lines as it did from 0.7.18; the report role reads
  every table of the migrated app and writes none; typecheck, lint, test and build are green; the doctor exits 0 and the
  audit finds no high or critical advisory. The pull request merges only with every CI job green, e2e included.

## Phase 2: Navigations return an interactive page

- Files: `e2e/wait-until-interactive.ts`, `e2e/test.ts`, `e2e/interactive-navigation.spec.ts`.
- Mode: TDD.
- Done when: the new spec fails without the wait and passes with it, and the whole e2e suite is green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 Lockfile resolves the versions `change.md` names; `npm outdated` lists only the two held majors
- [x] 1.2 Deploy files at 0.7.24: the lines added to the script equal the template's, plus the app's own values
- [x] 1.3 Report role tests: red on the old script (4 of 4), green on the new; the same SQL on a real PostgreSQL 16
  creates the role, a write as it is refused, and a role that may write is refused
- [x] 1.4 Gates green: typecheck, lint, test (239 files, 1967 tests), build, `grafana check`
- [x] 1.5 `npx softure-skills doctor` exit 0; `state` unchanged; `doctor --audit`: no high or critical advisory

### Phase 2: Navigations return an interactive page

#### Automated
- [x] 2.1 The spec is red without the wait (10 of 10 navigations returned too early) and green with it
- [x] 2.2 The whole e2e suite is green locally with 4 workers (226 passed)
