# Plan: bump-softure-skills-0-49-0

## Approach
Install 0.49.0, re-run the installer, move the two workflow pins, run `doctor --fix --write`, and run every gate,
the doctor and the audit.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`, `.claude/` (installer output), `AGENTS.md` (managed block),
  `.github/workflows/ci.yml`, `.github/workflows/roadmap-sync.yml`, `context/` (only if the doctor settles rows).
- Mode: test-after (no project code changes).
- Done when: the lockfile resolves skills 0.49.0; both workflow pins name 0.49.0; `doctor --fix --write` leaves 0
  failures; typecheck, lint and test are green; the doctor exits 0 with no `carried-target-unknown`; the audit
  finds no high or critical advisory; the pull request's CI is green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 Lockfile resolves skills 0.49.0 (equal to `npm view`); installer re-run
- [x] 1.2 `ci.yml` and `roadmap-sync.yml` pin `@softure-ai/skills@0.49.0`
- [x] 1.3 `npx softure-skills doctor --fix --write`: 0 edits, 0 failures remain; `state.json` unchanged
- [x] 1.4 Gates green: typecheck, lint (language scan), test (227 files, 1802 tests)
- [x] 1.5 `npx softure-skills doctor` exit 0, no `carried-target-unknown`; `npm audit`: 0 vulnerabilities
