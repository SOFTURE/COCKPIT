# Plan: bump-softure-packages-2026-12-06

## Approach
Install `@softure-ai/testing` 0.8.1 and run every gate, the build, the e2e, the doctor and the audit.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`.
- Mode: test-after (no project code changes; the existing e2e suite covers `shown()`).
- Done when: the lockfile resolves 0.8.1; typecheck, lint, test, build and e2e are green; doctor and audit pass; the
  pull request's CI is green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 Lockfile resolves testing 0.8.1 (equal to `npm view`) — 9e20157
- [x] 1.2 Gates green: typecheck, lint (language scan), test (213 files, 1687 tests) — 9e20157
- [x] 1.3 Build and e2e `npx playwright test` green: 213 passed, 1 skipped (5.8 min, 4 workers) — 9e20157
- [x] 1.4 `npx softure-skills doctor` exit 0; `doctor --audit`: no high or critical advisory — 9e20157
