# Plan: theme-notion-0-59

## Approach
Move `@softure-ai/theme-notion` to 0.59.0, run every gate and the e2e, and compare the screens the e2e photographs
(`E2E_EVIDENCE_DIR`, 1280 and 390 px, light and dark) before and after the bump. No project code changes.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`.
- Mode: test-after (dependency bump; the existing suite and e2e cover every use of the theme).
- Done when: the lockfile resolves `@softure-ai/theme-notion` 0.59.0; typecheck, lint and test are green; the e2e
  evidence screenshots taken on master and on the branch are pixel-identical (or every difference is explained);
  the doctor exits 0; the pull request's CI (gates, e2e, deploy-dry-run, cli-package, context-doctor) is green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 Lockfile resolves `@softure-ai/theme-notion` 0.59.0 (`npm ls`); no other package moves — 9dd853e
- [x] 1.2 Gates green: typecheck, lint (`eslint . --max-warnings 0` + language scan), test (225 files, 1790 tests); `npm run build` green — 9dd853e
- [x] 1.3 E2E evidence screens before and after compared: the 22 specs that photograph (`E2E_EVIDENCE_DIR`) ran on
  master d738aa7 and on the branch, 140 passed each time; of 416 pairs 127 are pixel-identical, and every other pair
  differs only by run data (timestamps, which fixture projects a parallel worker had registered) or by capture timing
  (a sticky header or an open menu caught at another moment); the same rows, badges, menus and dialogs render the same.
  Expected: the theme's CSS files are byte-identical and only `DocumentViewer`, which COCKPIT does not use, changed — 9dd853e
- [x] 1.4 `npx softure-skills doctor` exit 0 (`context/ contract OK`) — 9dd853e
- [x] 1.5 Pull request CI green (gates, e2e, deploy-dry-run, cli-package, context-doctor) on 9dd853e: run
  https://github.com/SOFTURE/COCKPIT/actions/runs/48800097703 — 9dd853e
