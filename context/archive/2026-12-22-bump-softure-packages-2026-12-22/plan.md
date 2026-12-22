# Plan: bump-softure-packages-2026-12-22

## Approach
Install the three packages that moved and the Playwright version their peer asks for, move the e2e image tag with it,
regenerate the state, and run every gate, the doctor and the audit.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`, `.github/workflows/ci.yml` (e2e image tag).
- Mode: test-after (no project code changes; the unit suite covers the observability start-up, the e2e suite the
  Radix-based menus, dialogs and popovers).
- Done when: the lockfile resolves the newest versions; typecheck, lint and test are green; the doctor exits 0 and the
  sweep has no incomplete entry; the audit finds no high or critical advisory. The pull request merges only with every
  CI job green, e2e on the new image included.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 Lockfile resolves observability 0.8.17, testing 0.8.4, theme-notion 0.64.1 (equal to `npm view`)
- [x] 1.2 `@playwright/test` 1.66.1 and the e2e image `v1.66.1-noble` (the tag exists in the registry)
- [x] 1.3 Gates green: typecheck, lint (language scan), test (227 files, 1804 tests), `grafana check`
- [x] 1.4 `npx softure-skills doctor` exit 0; `doctor --sweep`: 0 incomplete; `state` unchanged; `doctor --audit`:
  no high or critical advisory
