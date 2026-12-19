# Plan: bump-softure-packages-2026-12-19

## Approach
Install the one package that moved, regenerate the state, and run every gate, the doctor and the audit.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`.
- Mode: test-after (no project code changes; the existing suites cover the observability start-up).
- Done when: the lockfile resolves observability 0.8.16; typecheck, lint and test are green; the doctor exits 0
  and the sweep has no incomplete entry; the audit finds no high or critical advisory; the pull request's CI is
  green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 Lockfile resolves observability 0.8.16 (equal to `npm view`)
- [x] 1.2 Gates green: typecheck, lint (language scan), test (227 files, 1802 tests)
- [x] 1.3 `npx softure-skills doctor` exit 0; `doctor --sweep`: 0 incomplete; `state` unchanged; `doctor --audit`:
  no high or critical advisory
