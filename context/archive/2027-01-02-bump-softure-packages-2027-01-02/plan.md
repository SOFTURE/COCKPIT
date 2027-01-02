# Plan: bump-softure-packages-2027-01-02

## Approach
Raise the three ranges and the lockfile. The only visible
risk is the look of badges, statuses and buttons, whose styles move from utilities to component classes: the same
screens are captured on the old and the new build and compared pixel by pixel.
A difference is fixed in the app with an e2e assertion on the computed style.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`, `src/plan/plan-card.tsx`, `src/adapters/deploy/deploys-list.tsx`,
  `e2e/plan.spec.ts`, `e2e/deploys.spec.ts`.
- Mode: test-after.
- Done when: the gates and the full e2e are green and the captured screens match; the pull request merges only with
  every CI job green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 The lockfile resolves every direct `@softure-ai/*` package to the newest published version — e8ad9927
- [x] 1.2 Gates green: typecheck, lint, test (256 files, 2198 tests), build — e8ad9927
- [x] 1.3 Full e2e green on the new packages with four workers: 239 passed, 1 skipped (the evidence capture); the two changed specs again after the fix — e8ad9927
- [x] 1.4 Screens with badges, statuses and buttons look the same before and after: 88 captures of six specs, the rest differs only in the time shown — e8ad9927
- [x] 1.5 The icon of the "Blocked" and secret-check badges stays 12 px: e2e red without the fix, green with it — e8ad9927
- [x] 1.6 `npx softure-skills doctor` exit 0; no high or critical advisory — e8ad9927
