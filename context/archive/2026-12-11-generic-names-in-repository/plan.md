# Plan: generic-names-in-repository

## Approach
Replace the seven lines with fictional names, then add a unit test that tokenizes every tracked text file and
fails on any token whose SHA-256 digest is on a short list of known real names.

## Decisions (auto)
- See change.md `## Decisions (auto)`.

## Phase 1: Fictional names and the guard (TDD)
- Files: `tests/ci/no-real-names.test.ts` (new), `tests/shell/grouped-tabs.test.tsx`, the five archived
  `context/` files.
- Steps: write the test first and see it fail on the current lines; replace the names; see it pass.
- Done when: the guard fails before the replacements (naming file and line, never the name) and passes after;
  a test case proves a planted name is caught and a plain Polish word is not; typecheck, lint, unit tests and the
  pull request's CI (gates, e2e, deploy-dry-run, cli-package, context-doctor) are green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Fictional names and the guard

#### Automated
- [x] 1.1 The guard fails on the current lines and passes after the replacements (7 lines flagged before, 0 after; 4 tests pass) — 13691bc
- [x] 1.2 typecheck, lint and unit tests pass: 1759 passed (222 files); doctor OK — 13691bc
- [x] 1.3 The pull request's CI is green (verified on the pull request before merge; merge waits for every job)
