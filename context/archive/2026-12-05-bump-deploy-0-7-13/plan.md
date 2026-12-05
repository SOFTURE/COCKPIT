# Plan: bump-deploy-0-7-13

## Approach
Install `@softure-ai/deploy@0.7.13`, apply the 0.7.12 → 0.7.13 template diff of `deploy.sh`, move the workflow pins,
extend the pin test, build the helper image for real, run every gate.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`, `docker/server/deploy.sh`, `.github/workflows/deploy.yml`,
  `.github/workflows/release.yml`, `tests/deploy/production-stack.test.ts`.
- Mode: TDD (the pin test is red on the lockfile bump before the pins move).
- Done when: the lockfile resolves 0.7.13; the pin test and the new helper-image test are green; the image builds;
  typecheck, lint, test, build and e2e are green; the pull request's CI is green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 Lockfile resolves @softure-ai/deploy 0.7.13 (equal to `npm view`)
- [x] 1.2 `tests/deploy/production-stack.test.ts`: the pin test red on the bump (1 failed), 24/24 green after the pins move and the helper-image test is added
- [x] 1.3 Helper image built locally from the script's Dockerfile lines (`postgres:16-alpine` + Node from `node:22-alpine`, CLI 0.7.13 + backup 0.1.0): pg_dump/psql/pg_restore 16.16, node v22.23.5, `softure-deploy` runs as uid 1000
- [x] 1.4 Gates green: typecheck, lint, test; build; e2e; `npx softure-skills doctor` exit 0
