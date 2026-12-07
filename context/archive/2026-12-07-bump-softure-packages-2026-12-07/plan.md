# Plan: bump-softure-packages-2026-12-07

## Approach
Install `@softure-ai/skills` 0.44.1, re-run the installer (`npx softure-skills`), regenerate the state, move the CI
doctor pin, and run every gate, the doctor and the audit.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`, `.claude/skills/` and `.claude/softure-skills.json` (installer
  output), `.github/workflows/ci.yml` (doctor pin).
- Mode: test-after (no project code changes; `tests/ci/context-doctor-pin.test.ts` guards the pin).
- Done when: the lockfile resolves 0.44.1; the CI pin equals it; typecheck, lint and test are green; the doctor exits
  0 and the sweep has no incomplete entry; the audit finds no high or critical advisory; the pull request's CI is
  green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 Lockfile resolves skills 0.44.1 (equal to `npm view`); installer refreshed `.claude/skills/` — f56de09
- [x] 1.2 CI doctor pin moved to 0.44.1: `context-doctor-pin.test.ts` red on 0.44.0, green after — f56de09
- [x] 1.3 Gates green: typecheck, lint (language scan), test (216 files, 1717 tests) — f56de09
- [x] 1.4 `npx softure-skills doctor` exit 0; `doctor --sweep`: 0 incomplete; `state` unchanged; `doctor --audit`:
  no high or critical advisory (0 at any level) — f56de09
