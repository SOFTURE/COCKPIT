# Plan: bump-softure-packages-2026-12-24

## Approach
Install the eight packages on their own ranges. Three-way merge the 0.7.25 → 0.7.27 render of `softure-deploy init` into
the files the app owns, and move every deploy pin to the commit of `deploy@0.7.27`.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`, `Dockerfile`, `.github/workflows/{deploy,release}.yml`,
  `docker/server/deploy.sh`, `docker/prod/docker-compose.yml`, `docker/prod/hooks/lib.sh`, `scripts/deploy-dry-run.sh`,
  `tests/deploy/production-stack.test.ts`, `tests/mcp/{cockpit-fixture,server.test,health-answers.test}.ts`.
- Mode: TDD for the `npx` guard and the image cleanup, test-after for the rest.
- Done when: the server script differs from the 0.7.27 template by the same lines as it did from 0.7.25; the new tests
  fail on the old files and pass on the new; the gates are green; the pull request merges only with every CI job green,
  `e2e` and `deploy-dry-run` included.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 The lockfile resolves every `@softure-ai/*` package to the newest published version — f7ecc108
- [x] 1.2 Deploy files at 0.7.27: the app's own lines of the server script are unchanged — f7ecc108
- [x] 1.3 New deploy tests: red on the old files (4 of 4), green on the new — f7ecc108
- [x] 1.4 MCP tests expect the round-bracket form exactly (red with the old expectation, green with the new) — f7ecc108
- [x] 1.5 Gates green: typecheck, lint, test (254 files, 2175 tests), build — f7ecc108
- [x] 1.6 `npx softure-skills doctor` exit 0; no high or critical advisory — f7ecc108
