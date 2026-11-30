# Plan: workflow-broadcast-dispatch

## Approach
1. Migration `0017_add_broadcast_kind.sql`: `broadcasts.kind` (backfill `issue`, default dropped), `workflow_path`,
   `workflow_inputs jsonb`, `body` nullable, CHECK per kind; `broadcast_sends.status` gains `dispatched`, new columns
   `dispatch_ref`, `failure_status`, `run_id`, `run_url`, CHECK that `dispatched` has its ref.
2. `StoredBroadcast` becomes a discriminated union (`kind: "issue"` with `body`, `kind: "workflow"` with
   `workflow: { path, inputs }`); `markSendDispatched` records ref, run id and URL.
3. `ForgeClient.dispatchWorkflow(owner, name, { workflowFile, ref, inputs })`: `POST
   /repos/{o}/{r}/actions/workflows/{file}/dispatches` with `{ ref, inputs, return_run_details: true }`; `200` with the
   run or `204` without; every failure carries its HTTP status. Routed like `createIssue`. NFR-7 test allows it.
4. `src/forge/workflows.ts`: `listWorkflows` (active workflows: path and name). `src/broadcast/workflow-inputs.ts`:
   the `key=value` parser (blank lines skipped, value after the first `=`, keys unique, at most 10).
5. `src/broadcast/dispatch-workflow.ts`: one project's dispatch (ref from the stored default branch, failures mapped:
   404/403 `forge_refused`, 401 `forge_unauthorized`, 422 `workflow_rejected`, 429 `forge_rate_limited`, 5xx
   `forge_unavailable`, no status `dispatch_unknown`). `sendBroadcast` takes a `kind`; a workflow send never creates
   an issue nor wakes; a stale takeover becomes `dispatch_unknown`; a resubmit leaves `dispatch_unknown` alone; Retry
   dispatches it.
6. UI: a kind switch (theme `Tabs`) at the top of the form; "Run workflow" swaps the body for a workflow `Select`
   (listed on demand by a server action for the watched projects) with a note naming the picked projects that lack
   it, and an inputs `Textarea`. A `BroadcastKindBadge` ("Run workflow · <file>") next to the origin badge on the list
   and the detail page; the detail page shows the workflow and its inputs instead of the message. Send rows:
   `Dispatched` state, details `HTTP <status>`, token, last tried; Retry as today.
7. README: `Actions: read and write` and why. Messages in `en` and `pl`.

## Key decisions
- The badge names the workflow file (stable, the forge's id for the dispatch) rather than its display name.
- The workflow list is read on demand when the owner switches to "Run workflow", for every watched project once per
  page view; the form computes which picked projects lack the chosen path.
- MCP and scheduled tasks keep sending issue broadcasts only; MCP reads report the kind and a null body for a
  workflow broadcast.

## Phase 1: Dispatch broadcast
- Files: the migration, `modules/projects/{broadcasts,schema}.ts`, `src/forge/{client,token-router,workflows}.ts`,
  `src/broadcast/*`, `app/(app)/broadcast/**`, `src/mcp/broadcast-reads.ts`, `messages/{en,pl}.ts`, `README.md`,
  `tests/**`, `e2e/{fake-forge,broadcast-workflow.spec}.ts`.
- Mode: TDD for the parser, the client call and the send rules; view tests after the components.
- Done when: the item's tests pass (client mapping of 200/204/404/403/401/422/429/5xx; NFR-7 allows exactly two
  writes; two projects dispatched once each, resubmit dispatches nothing more, retry dispatches once, stale →
  `dispatch_unknown`, no issue and no wake; parser cases; migration on old broadcasts; view of badge and statuses);
  e2e: switch kind, pick, choose workflow, send, rows `Dispatched`, one 422 row with Retry, at 1280 and 390 px;
  screenshots light and dark inspected and stored; gates green; PR CI all green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Dispatch broadcast

#### Automated
- [x] 1.1 Migration and storage: kind columns, `dispatched` sends, old broadcasts read as `issue` — 94c924e
- [x] 1.2 `dispatchWorkflow` and `listWorkflows`: path, body, status mapping; NFR-7 allows exactly the two writes — 94c924e
- [x] 1.3 Inputs parser and the dispatch send rules (once per project, resubmit, retry, stale, no issue, no wake) — 94c924e
- [x] 1.4 Form kind switch, workflow select with missing projects, kind badge, dispatch rows — 94c924e
- [x] 1.5 E2e: dispatch to two projects, one 422 with Retry, 1280 and 390 px — 94c924e
- [x] 1.6 Gates green: typecheck, lint, unit, e2e — 9c6d9de (verified by agent: typecheck, lint, 1139 unit, full e2e 139 passed)

#### Manual
- [x] 1.7 Screenshots at 1280 and 390 px, light and dark, of the form and the detail page inspected (evidence store) — 9c6d9de (verified by agent: cockpit/evidence/workflow-broadcast-dispatch/01-compose, 02-detail, 03-list at 1280/390 light/dark)
