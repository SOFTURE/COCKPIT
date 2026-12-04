# Plan: bump-softure-packages-2026-12-03

## Approach
Install the five new versions, move the deploy pins with the deploy version, and run every gate, the doctor and the
audit. All releases are additive for this app.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`, `.github/workflows/deploy.yml`, `.github/workflows/release.yml`,
  `docker/server/deploy.sh`, `docker/prod/docker-compose.yml`, `docker/prod/hooks/lib.sh`,
  `tests/deploy/production-stack.test.ts`, `context/state.json` (by `softure-skills state`).
- Mode: test-after for the pins (existing guard seen red before they moved).
- Done when: the lockfile resolves every new version; typecheck, lint, test, doctor and audit are green; the pull
  request's CI is green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 Lockfile resolves charts 0.6.0, observability 0.8.10, theme-notion 0.50.0, config 0.1.9, deploy 0.7.12 (equal to `npm view`)
- [x] 1.2 Guard `tests/deploy/production-stack.test.ts` red before the pins moved (expected `DEPLOY_CLI="@softure-ai/deploy@0.7.12"`), green after (23/23)
- [x] 1.3 Gates green: typecheck, lint (language scan), test; `grafana check` exits 0
- [x] 1.4 `npx softure-skills doctor`: context/ contract OK; `doctor --audit`: no high or critical advisory
