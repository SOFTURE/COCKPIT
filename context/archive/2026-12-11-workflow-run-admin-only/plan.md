# Plan: workflow-run-admin-only

## Approach
Three layers: the send rule refuses a workflow broadcast from a non-admin (`isSenderAdmin`), the server action
requires the admin role and passes it, and the Actions page leaves the Run tab out for a teammate.

## Phase 1: Rule (TDD)
- 1.1 Red test in `tests/broadcast/send-workflow-broadcast.test.ts`: a workflow broadcast without `isSenderAdmin`
  (and with `false`) is refused with `broadcast.workflow_admin_only`, nothing is stored, nothing is dispatched; with
  `true` it dispatches (existing cases pass `true`). An issue broadcast without the flag still sends.
- 1.2 `BroadcastErrorCode` gains `broadcast.workflow_admin_only`; `sendBroadcast` checks it right after `getContent`;
  copy in `messages/en.ts` and `pl.ts`; MCP hint map; `PanelSend.isSenderAdmin` passed through `sendFromPanel`.
Done when: the new cases fail on master and pass.

## Phase 2: Action and page (TDD)
- 2.1 Red test `tests/actions/run-workflow-admin.test.ts`: a signed-in teammate calling `runWorkflowAction` is
  redirected to `/` before the database or forge is touched; an admin reaches `sendFromPanel` with
  `isSenderAdmin: true`.
- 2.2 `runWorkflowAction` calls `requireAdmin()` and passes `isSenderAdmin: true`.
- 2.3 Page: for a non-admin only the Runs tab, current tab forced to `runs`.
- 2.4 e2e: in `team.spec.ts` the teammate opens `/actions` and sees no Run tab and no "Run workflow" button, and the
  Runs list.
- 2.5 Gates: typecheck, lint, test; e2e `team.spec.ts` and `actions-workflow-run.spec.ts` locally.
Done when: unit and e2e checks pass.

## Phase 3: Merge
- 3.1 PR CI green on every job; merge after the coordinator's go; master CI green on the merge commit.

## Progress
### Phase 1: Rule
- [x] 1.1 Red test: 2 refusal cases failed on master's code (`npx vitest run tests/broadcast/send-workflow-broadcast.test.ts`)
- [x] 1.2 Implementation: `broadcast.workflow_admin_only` checked right after `getContent`; copy en/pl; MCP hint; `sendFromPanel` passes `isSenderAdmin`
### Phase 2: Action and page
- [x] 2.1 Red test: `tests/actions/run-workflow-admin.test.ts` 2 of 2 failed before the change
- [x] 2.2 Action: `requireAdmin()`, `isSenderAdmin: true`; the message action passes `false`
- [x] 2.3 Page: a teammate gets the Runs tab alone, `?tab=new` falls back to Runs
- [x] 2.4 e2e: `team.spec.ts` teammate check; local run of team, actions-workflow-run, broadcast, polish, slow-workflow-list: 40 passed, 1 skipped
- [x] 2.5 Gates green: typecheck, lint, test (222 files, 1760 tests)
### Phase 3: Merge
- [x] 3.1 PR #325 CI green on every job (gates, e2e, deploy-dry-run, cli-package, context-doctor), checked on the final head before the merge; master merged in after #324 (no conflict)
