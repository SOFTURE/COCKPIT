# Plan: actions-pinned-to-sha

## Approach
Add a unit test that reads every workflow and fails on a `uses:` without a 40-hex SHA, then pin the three actions.

## Decisions (auto)
- See change.md `## Decisions (auto)`.

## Phase 1: Pin every action and guard it (TDD)
- Files: `tests/ci/actions-pinned-to-sha.test.ts`, `.github/workflows/ci.yml`, `.github/workflows/publish-cli.yml`.
- Done when: the new test fails on master and passes after the pin; typecheck, lint and unit tests pass; the pull
  request's CI (gates, e2e, deploy-dry-run, cli-package, context-doctor) is green with the pinned actions.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Pin every action and guard it

#### Automated
- [ ] 1.1 The new test fails before the pin (12 unpinned references) and passes after it
- [ ] 1.2 typecheck, lint and unit tests pass
- [ ] 1.3 The pull request's CI runs green on the pinned actions
