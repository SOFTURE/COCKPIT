# Plan: retry-only-watched

## Approach
Put the check in the two retry rules, so no caller can pass it by, and let the broadcast view carry whether each
project is watched, so the page and `get_broadcast` say the same as the rule. Rejected: hiding the button only (the MCP
tool and a stale page would still retry), and deleting the sends of an unwatched project (it loses the history).

## Phase 1: Rule and screens (TDD)
- `src/broadcast/send-broadcast.ts`: after the "already sent" check, refuse with `broadcast.retry_not_watched`; a failed
  read of the list is `broadcast.storage_failed`. `Project.defaultBranch` is never null; the lookup in
  `dispatch-workflow.ts` goes.
- `src/routines/wake-issue.ts` `retryIssueWakeByNumber`: refuse with `wake.project_not_watched`.
- `src/broadcast/build-broadcast-view.ts`, `load-broadcasts.ts`: `SendView.isWatched` from `findRepositories`.
- `src/broadcast/send-row.tsx`: no Retry for an unwatched project; a muted line says why where a Retry would be.
- `src/mcp/broadcast-reads.ts`: `watched` per project, `canRetryFire` false when it is not.
- `messages/en.ts`, `messages/pl.ts`, the MCP tool description, `README.md`, `CHANGELOG.md`.
- Tests: both rules (issue and workflow broadcast, watched again), the view, the row, the MCP tool, and an e2e that
  removes a project in Settings and opens its broadcast.
- Done when: the new tests fail without the change and pass with it; every gate is green.

## Phase 2: Merge
Done when: every CI job is green on the pull request and on master after the merge.

## Progress
### Phase 1: Rule and screens
#### Automated
- [x] 1.1 New unit tests red before the change, green after it (11 failed on `83ce40a4`) — 8d386d5a
- [x] 1.2 typecheck, lint, unit tests, build and e2e green (1971 unit tests; locally the broadcast, actions and mcp e2e, 23 tests; the full e2e runs in the pull request's CI, which gates the merge) — 8d386d5a
- [x] 1.3 The row looked at on a 1280 px and a 390 px screen (light and dark, `01-unwatched` of the broadcast e2e) — 8d386d5a
### Phase 2: Merge
#### Automated
- [x] ~~2.1 Every CI job green on the pull request~~ — dropped: this file is archived inside that pull request, and branch protection holds the merge until every job is green
