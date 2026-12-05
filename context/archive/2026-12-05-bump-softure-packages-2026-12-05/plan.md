# Plan: bump-softure-packages-2026-12-05

## Approach
Install the four new versions, run the skills installer and regenerate the state, adapt the three places the releases
touch (the state reader, the e2e locator guard, the outbound link class), and run every gate, the e2e, the doctor and
the audit.

## Phase 1: Bump and adapt

- Files: `package.json`, `package-lock.json`, `AGENTS.md`, `.claude/`, `context/state.json`,
  `.github/workflows/ci.yml`, `src/state/state-schema.ts`, `tests/state/state-schema.test.ts`,
  `tests/support/state-fixture.ts`, `eslint.config.mjs`, `eslint/shown-page-locator.mjs` (removed), `e2e/test.ts`,
  `src/shell/outbound-link.tsx`.
- Mode: TDD for the state reader (unit tests red first); test-after for the lint guard (a probe spec shows the
  preset's rules fire) and the link class (existing markup test).
- Done when: the lockfile resolves every new version; typecheck, lint, test, build and e2e are green; doctor and audit
  pass; the pull request's CI is green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump and adapt

#### Automated
- [x] 1.1 Lockfile resolves theme-notion 0.54.0, config 0.3.0, testing 0.8.0, skills 0.44.0 (equal to `npm view`)
- [x] 1.2 `tests/state/state-schema.test.ts`: the version 4 expectations red before the reader change (2 failed), 21/21 green after
- [x] 1.3 Lint probe (a throwaway spec): `softure/shown-locators`, the `test` import restriction and the no-sleep guard each report an error
- [x] 1.4 `tests/ci/context-doctor-pin.test.ts` red on the 0.43.0 pin, green after the pin follows the lockfile
- [x] 1.5 Gates green: typecheck, lint (language scan), test (213 files, 1686 tests); build; e2e `npx playwright test` 212 passed, 1 skipped
- [x] 1.6 `npx softure-skills doctor` exit 0; `doctor --audit`: no high or critical advisory
