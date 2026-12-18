# Plan: bump-softure-packages-2026-12-18

## Approach
Install the four packages that moved together, refresh the skills, move the CI skills pins, regenerate the state,
and run every gate, the doctor and the audit. The jobs migration 0012 is applied by the module migration runner in
the unit-test template and the e2e run.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`, `.claude/`, `.github/workflows/ci.yml`,
  `.github/workflows/roadmap-sync.yml`.
- Mode: test-after (the existing guard tests prove the pins).
- Done when: the lockfile resolves the newest published versions; the context-doctor guard test is red after the
  install and green after the pins move; typecheck, lint and test are green; the doctor exits 0 and the sweep has
  no incomplete entry; the audit finds no high or critical advisory; the pull request's CI (e2e with migration 0012
  included) is green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 Lockfile resolves jobs 0.1.22, mcp-access 0.7.13, theme-notion 0.64.0, skills 0.46.1 (each equal to
  `npm view`)
- [x] 1.2 `npx vitest run tests/ci`: 2 failed (0.46.0 vs 0.46.1) after the install, 22 passed after the ci.yml and
  roadmap-sync.yml pins moved
- [x] 1.3 Gates green: typecheck, lint (language scan), test (227 files, 1802 tests, PGlite template with jobs
  migration 0012)
- [x] 1.4 `npx softure-skills doctor` exit 0; `doctor --sweep`: 0 incomplete; `state` unchanged; `doctor --audit`:
  no high or critical advisory
