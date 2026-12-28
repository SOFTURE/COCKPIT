# Plan: bump-softure-packages-2026-12-28-2

## Approach
Install the new theme and prove that every page still works and none loads more script than before.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`, `CHANGELOG.md`.
- Mode: test-after; no code of the project changes.
- Done when: the lockfile holds 0.68.2, the gates and the full e2e are green, and the pull request merges only with every
  CI job green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 The lockfile resolves every `@softure-ai/*` package to the newest published version — 351e24ef
- [x] 1.2 Page scripts measured before and after: no page grows; every page's scripts shrink by 14 to 67 KB gzipped — 351e24ef
- [x] 1.3 Gates green: typecheck, lint, test, build (256 files, 2191 tests) — 351e24ef
- [x] 1.4 Full e2e green: 239 passed, 1 skipped (the evidence capture) — 351e24ef
- [x] 1.5 `npx softure-skills doctor` exit 0; no high or critical advisory — 351e24ef
