# Plan: bump-softure-packages-2026-12-01

## Approach
Install the six new versions, refresh the skills and the context state, move the CI doctor pin with the skills
version, and run every gate, the doctor and the audit. All releases are additive for this app.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`, `.claude/`, `AGENTS.md` (managed block, by the installer),
  `context/state.json` (by `softure-skills state`), `.github/workflows/ci.yml` (doctor pin),
  `e2e/slow-repository-list.spec.ts` (sign-in adapted to testing 0.6.2).
- Mode: test-after. The pin is covered by the existing guard test, seen red before the pin moved.
- Done when: the lockfile resolves every new version; typecheck, lint, test, doctor and audit are green; the pull
  request's CI is green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 Lockfile resolves auth 0.2.25, mcp-access 0.7.11, security 0.2.13, theme-notion 0.43.0, testing 0.6.2, skills 0.42.1 (equal to `npm view`)
- [x] 1.2 Guard `tests/ci/context-doctor-pin.test.ts` red before the pin moved (expected 0.41.2 to equal 0.42.1), green after
- [x] 1.3 Gates green: typecheck, lint (language scan), test 1211/1211
- [x] 1.4 `npx softure-skills doctor`: context/ contract OK; `doctor --audit`: no high or critical advisory (0 total)
- [x] 1.5 `slow-repository-list.spec.ts` adapted to testing 0.6.2: red on the pull request's CI `e2e` job (run 46559836486) and locally without the fix (`npx playwright test --project=slow-list`: hint already "The list shows…", expected "Reading…"), green locally with it (1 passed)
