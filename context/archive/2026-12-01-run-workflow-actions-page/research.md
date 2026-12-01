# Research: run-workflow-actions-page

## Today
- `app/(app)/broadcast/page.tsx`: tabs New / Sent; New renders `BroadcastForm` with a "Kind" switch (Message / Run
  workflow); Sent lists every broadcast, workflow ones with `BroadcastKindBadge`.
- `src/broadcast/broadcast-form.tsx`: one client form for both kinds; the workflow half reads the workflows through
  `listWorkflowsAction` on the first switch, then `getWorkflowChoices`, `getWorkflowInputFields`,
  `WorkflowInputFields`.
- `app/(app)/broadcast/actions.ts`: `sendBroadcastAction` parses a discriminated union on `kind`, checks the workflow
  again for the picked projects (WD-2), calls `sendBroadcast` and redirects to `/broadcast/<id>`;
  `retryBroadcastSendAction` and `deleteBroadcastAction` serve both kinds.
- `app/(app)/broadcast/[id]/page.tsx`: one page for both kinds (message or workflow + inputs; each project as a
  `SendRow`).
- Links to `/broadcast/<id>`: Sent list, scheduled task rows (issue broadcasts only: scheduled workflow runs are not
  built), the MCP send tool (issue only: dispatch over MCP is deferred).
- Navigation: `src/shell/navigation.ts` (order tested in `tests/shell/navigation.test.ts`), icons in `app-sidebar.tsx`,
  labels in `messages.shell`.
- E2e: `e2e/broadcast-workflow.spec.ts` drives the kind switch on `/broadcast`; `e2e/polish.spec.ts` checks Polish
  copy per route.

## Findings
- `BroadcastView.kind` is available on every view, so lists can split by kind without a query change.
- No SOFTURE package covers this: it is page composition with theme components already in use.

## Decisions (auto)
- Route `/actions`, nav key `actions`, label "Actions" / "Akcje", icon `Zap`, placed right after Broadcast.
- Keep storage: a run is a broadcast of kind `workflow`. One pure `getBroadcastPath(kind, id)` decides the page.
- Frame skipped: the owner named the outcome and asked only to move it.
