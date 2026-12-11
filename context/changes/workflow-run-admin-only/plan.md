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
- [ ] 1.1 Red test
- [ ] 1.2 Implementation
### Phase 2: Action and page
- [ ] 2.1 Red test
- [ ] 2.2 Action
- [ ] 2.3 Page
- [ ] 2.4 e2e
- [ ] 2.5 Gates
### Phase 3: Merge
- [ ] 3.1 PR CI green, merged, master CI green
