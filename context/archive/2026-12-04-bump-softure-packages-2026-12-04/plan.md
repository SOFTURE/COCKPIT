# Plan: bump-softure-packages-2026-12-04

## Approach
Install the four new versions, adapt the two places the releases touch (the e2e fixture module and the scan's `off`
schedule), and run every gate, the e2e, the doctor and the audit.

## Phase 1: Bump and adapt

- Files: `package.json`, `package-lock.json`, `src/scan/scan-interval.ts`, `src/scan/scan-status.ts`,
  `softure.config.ts`, `tests/scan/scan-interval.test.ts`, `e2e/test.ts`, `e2e/worker-server.ts` (new),
  `e2e/app-server.ts` (removed), `e2e/cli.spec.ts`, `playwright.config.ts`, `eslint.config.mjs`.
- Mode: TDD for the scan schedule (unit tests red first); test-after for the e2e fixture (typecheck red on the old
  fixture, the e2e suite proves the new one).
- Done when: the lockfile resolves every new version; typecheck, lint, test, build and e2e are green; doctor and audit
  pass; the pull request's CI is green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump and adapt

#### Automated
- [x] 1.1 Lockfile resolves jobs 0.1.16, theme-notion 0.51.0, config 0.2.0, testing 0.7.0 (equal to `npm view`)
- [x] 1.2 Typecheck red after the install (`e2e/test.ts` `isolatedServer: false` against the package's options type; `schedule.everySeconds` possibly null), green after the adaptation
- [x] 1.3 `tests/scan/scan-interval.test.ts`: 3 new expectations red before `getScanSchedule` / `getScheduleIntervalMinutes`, 7/7 green after
- [x] 1.4 Gates green: typecheck, lint (language scan), test (208 files); build; e2e `npx playwright test` 206 passed, 1 skipped
- [x] 1.5 `npx softure-skills doctor --audit`: no high or critical advisory
