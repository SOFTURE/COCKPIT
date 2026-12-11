# Plan: theme-notion-0-60

## Approach
Move `@softure-ai/theme-notion` to 0.60.0, run every gate and the e2e, and compare the screens the e2e photographs
(`E2E_EVIDENCE_DIR`, 1280 and 390 px, light and dark) before and after the bump. No project code changes.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`.
- Mode: test-after (dependency bump; the existing suite and e2e cover every use of the theme).
- Done when: the lockfile resolves `@softure-ai/theme-notion` 0.60.0; typecheck, lint and test are green; the e2e
  evidence screenshots taken on master and on the branch are pixel-identical (or every difference is explained);
  the doctor exits 0; the pull request's CI (gates, e2e, deploy-dry-run, cli-package, context-doctor) is green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 Lockfile resolves `@softure-ai/theme-notion` 0.60.0 (`npm ls`); no other package moves (lockfile diff: that
  package's entry and the root range only) — c9d9003
- [x] 1.2 Gates green: typecheck, lint, test (226 files, 1791 tests); `npm run build` green — c9d9003
- [x] 1.3 E2E evidence screens before and after compared: the e2e ran with `E2E_EVIDENCE_DIR` on master 3ad3394 and
  on the branch, 220 passed each time; of 472 pairs 146 are pixel-identical, and every other pair differs only by run
  data (timestamps, relative times, which fixture projects and groups a parallel worker had registered, so list
  lengths and inbox counts) or by capture timing; the same rows, badges, menus and dialogs render the same. Expected:
  the theme's CSS files are byte-identical and only the three loading components, which COCKPIT does not render,
  changed. Stored pairs (inbox, scheduled task dialog, board, projects at 390 px):
  `cockpit/evidence/theme-notion-0-60/` in the project files — c9d9003
- [x] 1.4 `npx softure-skills doctor` exit 0 (`context/ contract OK`) — c9d9003
- [x] 1.5 Pull request CI green (gates, e2e, deploy-dry-run, cli-package, context-doctor) on 01d1059 (the bump with
  master 28977b0 merged in): run https://github.com/SOFTURE/COCKPIT/actions/runs/48820607164 — 01d1059
