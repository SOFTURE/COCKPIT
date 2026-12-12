# Plan: bump-softure-packages-2026-12-12

## Approach
Install the three packages that moved together, check for pins and API uses the release notes touch, regenerate the
state, and run every gate, the doctor and the audit.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`.
- Mode: test-after (no project code changes).
- Done when: the lockfile resolves the newest published versions; typecheck, lint and test are green; the doctor
  exits 0 and the sweep has no incomplete entry; the audit finds no high or critical advisory; the pull request's CI
  (gates, e2e, deploy-dry-run, cli-package, context-doctor) is green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 Lockfile resolves jobs 0.1.17, theme-notion 0.61.0, ui 0.3.12 (each equal to `npm view`); no other pin
  names the old versions (grep of `.github/`, `context/workflow.json`, `deploy.json`, `docker/`)
- [x] 1.2 Gates green: typecheck, lint (language scan), test (227 files, 1799 tests)
- [x] 1.3 `npx softure-skills doctor` exit 0; `doctor --sweep`: 0 incomplete; `state` unchanged; `doctor --audit`:
  no high or critical advisory (`npm audit`: 0 at any level)
