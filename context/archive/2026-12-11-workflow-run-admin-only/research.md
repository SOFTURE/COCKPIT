# Research: workflow-run-admin-only

## Today
- `app/(app)/actions/actions.ts` `runWorkflowAction`: `requireUser()`, parses the form, re-reads the picked workflow's
  definitions, then `sendFromPanel({ content: { kind: "workflow", ... } })`.
- `src/broadcast/send-from-panel.ts`: calls `sendBroadcast` with the signed-in member as sender; maps a
  `broadcast.<key>` error to `messages.broadcast.errors[key]` (the type forces every code into the dictionary).
- `src/broadcast/send-broadcast.ts` `sendBroadcast`: `getContent` validates the content (title, workflow path, input
  count) before `saveBroadcast` and the per-project claim (`holdSend`) and dispatch (`dispatchHeldSend`).
- Other `sendBroadcast` callers: `src/mcp/broadcast-as-account.ts` (issue only, `body`), `src/scheduled/run-scheduled-task.ts`
  (issue only, `body`). MCP has no workflow send.
- `src/mcp/broadcast-tool.ts` `getBroadcastErrorHints` maps every `BroadcastErrorCode` to the panel's copy (a typed
  record, so a new code must be added there).
- `app/(app)/actions/(list)/page.tsx` already loads `hasRole(ADMIN_ROLE)` as `isAdmin` (delete scope).
- Retry: `retryBroadcastSend` (panel `retryBroadcastSendAction`, MCP `retry_broadcast_send`) — owned by the #319
  change, which adds the workflow-admin rule there.

## Tests
- `tests/broadcast/send-workflow-broadcast.test.ts` calls `sendBroadcast` with workflow content (PGlite + fake forge):
  those calls need `isSenderAdmin: true`.
- `tests/routines/routine-actions-admin.test.ts` shows how to test a server action with module mocks.
- `e2e/team.spec.ts` is the only spec signed in as the (non-admin) teammate.

## Risks
- Missing `isSenderAdmin` in a test makes it fail with the new code: intended, every workflow call site is updated.
