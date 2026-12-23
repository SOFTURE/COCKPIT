# Plan: remove-node-20-actions

## Approach
Move the three actions to their current Node.js 24 releases in `ci.yml` and `publish-cli.yml`, and add a test that an
action has one pinned commit across all workflows, so a partial bump like the one in PR #392 fails.

## Phase 1: Bump

- Files: `.github/workflows/{ci,publish-cli}.yml`, `tests/ci/actions-pinned-to-sha.test.ts`.
- Mode: TDD; the new test fails on the mixed checkout pins first.
- Done when: the test passes; typecheck, lint and test are green; the pull request's `ci` run is green with no Node.js 20
  annotation. `publish-cli` is not run: its proof is the local npm check in `research.md`, and the same two actions in `ci`.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 One pinned commit per action across the workflows, guarded by a test that failed before the bump — 6dbb5f23
- [x] 1.2 checkout v7.0.1, setup-node v7.2.0 and upload-artifact v7.0.2 by full SHA in `ci` and `publish-cli` — 6dbb5f23
- [x] 1.3 Gates green: typecheck, lint, test — 6dbb5f23
- [x] 1.4 The pull request's `ci` run has no Node.js 20 annotation (run 51342070897) — 6dbb5f23
