# Plan: bump-softure-packages-2026-12-25

## Approach
Install the two packages on their own ranges and prove the one behaviour that reaches the app, Back with an open dialog,
in the browser.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`, `e2e/back-closes-dialog.spec.ts`.
- Mode: test-after.
- Done when: the new test fails on theme-notion 0.64.2 and passes on 0.65.0; the gates and the full e2e are green; the
  pull request merges only with every CI job green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 The lockfile resolves every `@softure-ai/*` package to the newest published version — 1c57ee35
- [x] 1.2 Back closes the open dialog first: red on 0.64.2 (the page left for /plan), green on 0.65.0 — 1c57ee35
- [x] 1.3 A dialog closed by saving leaves no extra back step (green on both versions; guards the new history entry) — 1c57ee35
- [x] 1.4 Gates green: typecheck, lint, test (254 files, 2175 tests), build — 1c57ee35
- [x] 1.5 Full e2e green with four workers: 236 passed, 1 skipped (the evidence capture) — 1c57ee35
- [x] 1.6 `npx softure-skills doctor` exit 0; no high or critical advisory — 1c57ee35
