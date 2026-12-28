# Plan: bump-softure-packages-2026-12-28-2

## Approach
Install the new theme and prove that every page still works and none loads more script than before.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`, `CHANGELOG.md`.
- Mode: test-after; no code of the project changes.
- Done when: the lockfile holds 0.68.2, the gates and the full e2e are green, and the pull request merges only with every
  CI job green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [ ] 1.1 The lockfile resolves every `@softure-ai/*` package to the newest published version
- [ ] 1.2 Page scripts measured before and after: no page grows
- [ ] 1.3 Gates green: typecheck, lint, test, build
- [ ] 1.4 Full e2e green
- [ ] 1.5 `npx softure-skills doctor` exit 0; no high or critical advisory
