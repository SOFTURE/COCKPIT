# Plan: bump-packages-2026-12-23

## Approach
Install both packages, apply the template's own diff to `docker/server/deploy.sh`, which carries the app's values, move
every deploy pin to the commit of `deploy@0.7.25`, and drop the wait `@softure-ai/testing` now brings.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`, `.github/workflows/{deploy,release}.yml`, `docker/server/deploy.sh`,
  `docker/prod/docker-compose.yml` and `docker/prod/hooks/lib.sh` (headers), `tests/deploy/production-stack.test.ts`,
  `tests/deploy/report-role.test.ts`, `e2e/test.ts`, `e2e/wait-until-interactive.ts` (removed).
- Mode: TDD for the report role, test-after for the rest.
- Done when: the script differs from the 0.7.25 template by the same lines as it did from 0.7.24; the gates are green;
  the pull request merges only with every CI job green, e2e included.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 `npm outdated` lists only the two held majors — 3d7faa15
- [x] 1.2 Deploy files at 0.7.25: only the version differs in the app's own lines — 3d7faa15
- [x] 1.3 Report role tests: red on the old script, green on the new (2 of 6 red on the old script) — 3d7faa15
- [x] 1.4 Gates green: typecheck, lint, test, build (254 files, 2170 tests) — 3d7faa15
- [x] 1.5 `interactive-navigation.spec.ts` green on the package's own wait — 3d7faa15
- [x] 1.6 `npx softure-skills doctor` exit 0; no high or critical advisory — 3d7faa15
