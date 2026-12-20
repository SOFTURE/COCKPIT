# Plan: bump-softure-deploy-0-7-18

## Approach
Bump the package, apply the 0.7.18 template change to the app's own `deploy.sh`, move the pins, guard the new
behaviour with tests, merge, release, deploy, then verify on the server.

## Phase 1: Bump and release

- Files: `package.json`, `package-lock.json`, `docker/server/deploy.sh`, `Dockerfile`, `docker/prod/docker-compose.yml`
  (header), `docker/prod/hooks/lib.sh` (header), `.github/workflows/deploy.yml`, `.github/workflows/release.yml`,
  `tests/deploy/production-stack.test.ts`.
- Mode: TDD (the guard tests fail on the old `deploy.sh`, pass on the new one).
- Done when: the guard tests are red without the `deploy.sh` change and green with it; the gates and the PR's CI are
  green; the release workflow cuts a tag and the deploy run is green; on the server the health route answers, this
  app's helper image exists under the new name, one `maintain` ends `result|ok` with `step|offsite-backup|ok` (or
  `not configured`), and `docker images` before and after show no other app's helper image removed.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump and release

#### Automated
- [x] 1.1 Lockfile resolves `@softure-ai/deploy` 0.7.18 (equal to `npm view`)
- [x] 1.2 `npx vitest run tests/deploy`: 3 failed with the old `deploy.sh`, 25 passed with the new one; `bash -n` OK
- [x] 1.3 Gates green: typecheck, lint, test (227 files)
- [x] 1.4 PR CI green (gates, e2e, deploy-dry-run, cli-package, context-doctor), merged #361 as `c770ad8`; main CI green https://github.com/SOFTURE/COCKPIT/actions/runs/50594015451
- [x] 1.5 Release `v2026.12.20` on `c770ad8`; deploy run green with `result|ok`, health 200, verify 2/2 + origin https://github.com/SOFTURE/COCKPIT/actions/runs/50594037773
- [x] 1.6 Server: containers on `v2026.12.20` healthy, no error lines in app/worker logs, no Grafana rule firing/pending/error; `softure-deploy-tools-cockpit:0.7.18-pg16` exists; one `maintain`: `result|ok`, `step|offsite-backup|ok|not configured`, `tools-images` removed 0; other apps' helper images identical before and after (`softure-deploy-tools-vps-mcp:0.7.18-pg17`, `softure-deploy-tools:0.7.17-pg17`, `trip-planner-deploy-tools:0.7.17-pg17`)
