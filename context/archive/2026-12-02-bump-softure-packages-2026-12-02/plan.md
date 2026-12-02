# Plan: bump-softure-packages-2026-12-02

## Approach
Install the four new versions and the audit fix, move the deploy pins with the deploy version, add the Grafana rules
check to CI, and run every gate, the doctor and the audit. All releases are additive for this app.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`, `.github/workflows/deploy.yml`, `.github/workflows/release.yml`,
  `.github/workflows/ci.yml`, `docker/server/deploy.sh`, `docker/prod/docker-compose.yml`,
  `docker/prod/hooks/lib.sh`, `tests/deploy/production-stack.test.ts`, `tests/ci/grafana-rules-check.test.ts` (new),
  `context/state.json` (by `softure-skills state`).
- Mode: test-after for the pins (existing guard seen red before they moved); TDD for the CI check (new guard red
  first).
- Done when: the lockfile resolves every new version; typecheck, lint, test, doctor and audit are green; the pull
  request's CI is green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 Lockfile resolves observability 0.8.9, theme-notion 0.45.0, config 0.1.8, deploy 0.7.11 (equal to `npm view`), cross-spawn 7.1.2
- [x] 1.2 Guard `tests/deploy/production-stack.test.ts` red before the pins moved (expected `DEPLOY_CLI="@softure-ai/deploy@0.7.11"`), green after (24/24)
- [x] 1.3 Guard `tests/ci/grafana-rules-check.test.ts` red before the CI step (gates job lacks `npx softure-observability grafana check`), green after; `grafana check` exits 0 (folder "cockpit", 3 rules)
- [x] 1.4 Gates green: typecheck, lint (language scan), test
- [x] 1.5 `npx softure-skills doctor`: context/ contract OK; `doctor --audit`: no high or critical advisory
