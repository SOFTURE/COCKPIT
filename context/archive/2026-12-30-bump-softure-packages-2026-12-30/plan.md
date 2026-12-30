# Plan: bump-softure-packages-2026-12-30

## Approach
Raise the five ranges and the lockfile. Nothing in the app's code changes, so no new test is needed; the existing sidebar,
tooltip, CSP and worker tests cover the behaviour the packages touch.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`.
- Mode: test-after.
- Done when: the gates and the full e2e are green; the pull request merges only with every CI job green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 The lockfile resolves every `@softure-ai/*` package to the newest published version — 47ac4845
- [x] 1.2 Gates green: typecheck, lint, test (256 files, 2198 tests), build — 47ac4845
- [x] 1.3 Full e2e green with four workers: 239 passed, 1 skipped (the evidence capture) — 47ac4845
- [x] 1.4 `npx softure-skills doctor` exit 0; no high or critical advisory — 47ac4845
