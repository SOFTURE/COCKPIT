# Plan: security-0-2-16

## Approach
Move `@softure-ai/security` to 0.2.16, prove `npm audit` is clean and `css-what` 6 is gone from the tree, and run
every gate. No project code changes.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`.
- Mode: test-after (dependency bump; the existing suite covers every use of `@softure-ai/security`).
- Done when: the lockfile resolves `@softure-ai/security` 0.2.16; `npm audit` reports 0 vulnerabilities;
  `npm ls css-what` shows no 6.x; typecheck, lint and test are green; the doctor exits 0; the pull request's CI
  (gates, e2e, deploy-dry-run, cli-package, context-doctor) is green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 Lockfile resolves `@softure-ai/security` 0.2.16; `npm ls css-what` shows only 8.1.0 (via `css-select` 7.0.0);
  `node-html-parser` left the tree — d71acf0
- [x] 1.2 `npm audit` reports `found 0 vulnerabilities` (baseline: 4 moderate in `css-what`) — d71acf0
- [x] 1.3 Gates green: typecheck, lint (`eslint . --max-warnings 0` + language scan), test (224 files, 1775 tests) — d71acf0
- [x] 1.4 `npx softure-skills doctor` exit 0 (`context/ contract OK`) — d71acf0
- [x] 1.5 Pull request CI green (gates, e2e, deploy-dry-run, cli-package, context-doctor) on ebb57bb: run
  https://github.com/SOFTURE/COCKPIT/actions/runs/48782069821 — ebb57bb
