# Plan: prod-stack-least-privilege

## Approach
Bump `@softure-ai/deploy` to `^0.7.15`, take the hardening and the pinned image lines from a fresh 0.7.15 `init`
output into COCKPIT's own files, guard them with a unit test, and extend the deploy dry run so it proves every
container runs with least privilege.

## Phase 1: Harden and pin

- Files: `package.json`, `package-lock.json`, `Dockerfile`, `docker/prod/docker-compose.yml`,
  `docker/server/deploy.sh`, `docker/prod/hooks/lib.sh`, `.github/dependabot.yml`, `scripts/deploy-dry-run.sh`,
  `tests/ci/production-stack-hardening.test.ts`.
- Mode: TDD (the test fails on master's files, passes after).
- Steps: every service `cap_drop: [ALL]` and `no-new-privileges:true`; Postgres adds back `CHOWN`, `DAC_OVERRIDE`,
  `FOWNER`, `SETGID`, `SETUID`; app, worker and migrate `read_only: true` (app tmpfs `/tmp` and `/app/.next/cache`
  owned by uid 1001, worker tmpfs `/tmp`); `postgres:16.16@sha256:…`, `ARG NODE_IMAGE=node:22.24.0-alpine@sha256:…`,
  helper image pins in `deploy.sh`; dry run inspects each container (ReadonlyRootfs, CapDrop, SecurityOpt), checks
  the app's and worker's root refuse a write while their tmpfs accept one, and that migrate exited 0.
- Done when: the test fails on master's files and passes after; gates green; `scripts/deploy-dry-run.sh` green
  locally and in CI; the pull request's CI (gates, e2e, deploy-dry-run, cli-package, context-doctor) is green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Harden and pin

#### Automated
- [x] 1.1 `tests/ci/production-stack-hardening.test.ts` fails on master's files (5 of 6) and passes after (6 of 6) — 43f67c1
- [x] 1.2 Gates green: typecheck, lint, test (227 files, 1799 tests, pre-push hook) — 4bd69af
- [x] 1.3 Local deploy dry run green: stack healthy, app/worker/migrate read-only, no capabilities, migrate exit 0
  (`DRY_RUN_IMAGE_BUILT=1 scripts/deploy-dry-run.sh`, image built locally with the sandbox's proxy CA in the builder
  stage only) — 43f67c1
- [x] 1.4 `npx softure-skills doctor` exit 0 (`context/ contract OK`) — 4bd69af
- [x] 1.5 Pull request CI green (gates, e2e, deploy-dry-run, cli-package, context-doctor) on 4bd69af: run
  https://github.com/SOFTURE/COCKPIT/actions/runs/48834404500 — 4bd69af
