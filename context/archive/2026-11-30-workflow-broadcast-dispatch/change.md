---
change_id: workflow-broadcast-dispatch
title: "A broadcast dispatches a workflow in every chosen project"
status: archived
archived_at: 2026-11-30
roadmap_item: WD-1
branch: claude/project-thread-i04qx4
created: 2026-11-30
updated: 2026-11-30
---

## Intent
On the broadcast page the owner switches the kind to "Run workflow", picks the projects, picks the workflow (a select of the active workflows `GET /repos/{o}/{r}/actions/workflows` lists for the chosen projects, by file path; a workflow missing in a chosen project shows that project as not having it before sending), types the inputs (`key=value` lines, at most 10, the forge's limit; values as text) and sends. COCKPIT stores the broadcast with its kind (`issue` | `workflow`), the workflow path, the ref (the repository's default branch) and the inputs, claims each project's send first (the same `holdSend`), and dispatches through `POST /repos/{owner}/{repo}/actions/workflows/{file}/dispatches` with the token that reads the repository. No issue is created and no routine fires. A send ends `dispatched` (with the time) or `failed` with the HTTP status and the token's label (`forge_refused` for 404/403, `forge_unauthorized`, `forge_rate_limited`, `forge_unavailable`, and `workflow_rejected` for 422: inputs or a workflow without `workflow_dispatch`); Retry works as for issue sends. A resubmitted form never dispatches twice: a send already `dispatched` or held by a live request is left alone; a send left `creating` past `STALE_SEND_MS` is resolved by the rule research picks (see Unknowns). The list and the detail show the kind badge. `ForgeClient.dispatchWorkflow` is the only new write; NFR-7's test allows exactly it and the cockpit-issue POST. README lists `Actions: read and write` and why. Issue broadcasts behave exactly as today.

## Context
Taken from the backlog of the queued roadmap workflow-dispatch when the owner promoted it to work (cockpit issue
#190, 2026-11-30); the prepared entry is kept next to this file as `backlog-input.md`.

The roadmap item (workflow-dispatch), verbatim:

### WD-1: A broadcast dispatches a workflow in every chosen project
- **Change ID:** `workflow-broadcast-dispatch`
- **Status:** ready
- **Outcome:** on the broadcast page the owner switches the kind to "Run workflow", picks the projects, picks the
  workflow (a select of the active workflows `GET /repos/{o}/{r}/actions/workflows` lists for the chosen projects, by
  file path; a workflow missing in a chosen project shows that project as not having it before sending), types the
  inputs (`key=value` lines, at most 10, the forge's limit; values as text) and sends. COCKPIT stores the broadcast
  with its kind (`issue` | `workflow`), the workflow path, the ref (the repository's default branch) and the inputs,
  claims each project's send first (the same `holdSend`), and dispatches through
  `POST /repos/{owner}/{repo}/actions/workflows/{file}/dispatches` with the token that reads the repository. No issue
  is created and no routine fires. A send ends `dispatched` (with the time) or `failed` with the HTTP status and the
  token's label (`forge_refused` for 404/403, `forge_unauthorized`, `forge_rate_limited`, `forge_unavailable`, and
  `workflow_rejected` for 422: inputs or a workflow without `workflow_dispatch`); Retry works as for issue sends. A
  resubmitted form never dispatches twice: a send already `dispatched` or held by a live request is left alone; a send
  left `creating` past `STALE_SEND_MS` is resolved by the rule research picks (see Unknowns). The list and the detail
  show the kind badge. `ForgeClient.dispatchWorkflow` is the only new write; NFR-7's test allows exactly it and the
  cockpit-issue POST. README lists `Actions: read and write` and why. Issue broadcasts behave exactly as today.
- **Prerequisites:** —
- **Owner step:** add `Actions: read and write` to `FORGE_TOKEN` and every token in `FORGE_EXTRA_TOKENS` (repository
  permissions of the fine-grained tokens); until then a dispatch fails with `forge_refused` and names the token.
- **Touches (estimate):** `src/forge/client.ts`, `src/forge/workflows.ts` (new), `src/broadcast/send-broadcast.ts`,
  `src/broadcast/dispatch-workflow.ts` (new), `modules/projects/broadcasts.ts`, `modules/projects/migrations/<next>_add_broadcast_kind.sql`,
  `src/broadcast/broadcast-form.tsx`, `src/broadcast/broadcast-form-state.ts`, `app/(app)/broadcast/actions.ts`,
  `app/(app)/broadcast/page.tsx`, `app/(app)/broadcast/[id]/page.tsx`, `src/broadcast/build-broadcast-view.ts`,
  `src/broadcast/send-row.tsx`, `src/broadcast/send-status.tsx`, `tests/forge/no-other-writes.test.ts`,
  `tests/support/fake-forge-routes.ts`, `messages/en.ts`, `messages/pl.ts`, `README.md`, `tests/**`, the broadcast e2e.
- **Size:** M
- **Unknowns:**
  - Idempotency of a dispatch whose answer was lost: whether the forge's `return_run_details: true` (answer `200`
    with `workflow_run_id`) is available to the tokens and the forge COCKPIT targets, so a takeover can look for that
    run; else the takeover marks a stale `creating` dispatch `failed` with `dispatch_unknown` and the owner decides on
    Retry (never an automatic second dispatch). Recommended: the second, plus storing `workflow_run_id` when the
    answer carries it. (owner: research; blocks: no)
  - Whether the kind lives as a column on `broadcasts` (body nullable for `workflow`) or as a `broadcast_workflows`
    table; recommended: columns `kind`, `workflow_path`, `workflow_ref`, `workflow_inputs jsonb` with a CHECK per
    kind, and `broadcast_sends.status` gains `dispatched`. (owner: research; blocks: no)
- **Tests:** `dispatchWorkflow` posts exactly the path and JSON body (`ref`, `inputs`) and maps 204, 404, 403, 401,
  422, 429, 5xx; NFR-7's test: the only non-GET requests are the issue POST and the dispatch POST; send: two projects
  dispatched once each, a resubmitted form dispatches nothing more, a retry of a failed send dispatches once, a stale
  `creating` send follows the chosen rule, no issue is created and no wake runs for a workflow broadcast; the inputs
  parser (empty, `=` in a value, duplicate key, more than 10, blank lines); the migration on a database with old
  broadcasts (all `issue`); view tests of the kind badge and the dispatch statuses; e2e with the fake forge: switch
  kind, pick projects and a workflow, send, both rows `Dispatched`, one 422 row with Retry; at 1280 and 390 px.
- **Risk:** a second dispatch after a lost answer runs the workflow twice; the claim and the stale rule guard it. A
  workflow picked by path that differs per project; the per-project "does not have it" mark guards it.
- **Baseline:** today N cockpit issues and N command threads (three of them stopped on one run); after: N dispatches
  from one press.
- **PRD refs:** FR-5, NFR-5, NFR-7 (PRD v4; #180)
- **Input:** context/archive/2026-11-30-workflow-broadcast-dispatch/change.md

Findings gathered while recording the roadmap (2026-11-30, master 23d2ee2):
- Issue #180 (opened by the owner, 2026-11-30): a broadcast kind "Run workflow" that dispatches a picked workflow with
  inputs through `POST /repos/{owner}/{repo}/actions/workflows/{file}/dispatches`, no issue and no routine fire; per
  project: dispatched, the run (link, status, conclusion, refreshed by the scan), a failed dispatch names the HTTP
  status with Retry; same idempotency as issue broadcasts; the list shows the kind. Measured: on one issue broadcast
  of a workflow, three command threads were stopped by the agent harness before reaching the forge.
- The owner's order on 2026-11-30 ("you have a new issue, take it for realization") is the word #180 asked for on the
  access rule; AGENTS.md and PRD v4 (NFR-5, NFR-7) record it with this roadmap.
- `src/broadcast/send-broadcast.ts`: `holdSend` claims (`claimSend`) or takes over (`takeOverSend`) a send;
  `STALE_SEND_MS` 10 min; `SEND_CONCURRENCY` 4; `SendFailure` and `toSendFailure` map forge failures; issue sends look
  for the broadcast marker before creating, which a dispatch cannot do (the forge answers 204 with no body unless
  `return_run_details` is asked for).
- Storage: `modules/projects/broadcasts.ts`, tables `broadcasts` / `broadcast_sends` (0005, 0006, 0014). Last
  migration 0014; CT-41..CT-45 may take the next numbers.
- Forge: `src/forge/client.ts` has one `post` (issue creation); `tests/forge/no-other-writes.test.ts` calls every
  client method and allows only that POST; `src/forge/runs.ts` `runSchema` has no `event`; token routing in
  `src/forge/token-router.ts` labels a refusal with its token.
- UI: `src/broadcast/broadcast-form.tsx` (title, body, shared `ProjectPicker`), `build-broadcast-view.ts`,
  `send-row.tsx`, `send-status.tsx`, `send-row-menu.tsx`, `broadcast-origin-badge.tsx` (CT-40); pages under
  `app/(app)/broadcast/`.
- Scheduled tasks call `sendBroadcast` (`src/scheduled/run-scheduled-task.ts`); a scheduled workflow broadcast is a
  deferred idea, so they keep sending issue broadcasts only.
- No YAML parser is a direct dependency (`yaml`, `js-yaml` only transitive).

## Constraints
- Owns (exclusive while it runs): `src/forge/client.ts`, `src/forge/workflows.ts` (new), `src/broadcast/send-broadcast.ts`, `src/broadcast/dispatch-workflow.ts` (new), `modules/projects/broadcasts.ts`, `modules/projects/migrations/<next>_add_broadcast_kind.sql`, `src/broadcast/broadcast-form.tsx`, `src/broadcast/broadcast-form-state.ts`, `app/(app)/broadcast/actions.ts`, `app/(app)/broadcast/page.tsx`, `app/(app)/broadcast/[id]/page.tsx`, `src/broadcast/build-broadcast-view.ts`, `src/broadcast/send-row.tsx`, `src/broadcast/send-status.tsx`, `tests/forge/no-other-writes.test.ts`, `tests/support/fake-forge-routes.ts`, `messages/en.ts`, `messages/pl.ts`, `README.md`, `tests/**`, the broadcast e2e.
- Prerequisites: — (queued after cockpit-mcp-broadcast)
- Follow the roadmap's binding layout rule and test rule; evidence at 1280 and 390 px, light and dark, through
  `softure-evidence`, never in git.
- Toward watched repositories COCKPIT writes only cockpit issues and workflow dispatches the owner ordered (AGENTS.md,
  PRD v4 NFR-7).
- WD-1 only: the access change is exactly one write, the workflow dispatch of a workflow the owner picked; no rerun, cancel or file write.

## Decisions (auto)
- The kind lives as columns on `broadcasts` (`kind`, `workflow_path`, `workflow_inputs jsonb`, `body` nullable) with a
  CHECK per kind; `broadcast_sends.status` gains `dispatched`.
- The ref is stored per send (`dispatch_ref`: each project's default branch at dispatch time), not as one
  `workflow_ref` on the broadcast, because the picked projects can have different default branches.
- A lost answer or a stale `creating` workflow send becomes `failed` with `dispatch_unknown`; a resubmitted form
  leaves it alone and only Retry dispatches again. The dispatch asks for `return_run_details: true` and stores the
  run id and link when the forge returns them; a bare `204` still counts as dispatched.
- A 422 is `workflow_rejected` with its HTTP status on the row; every other refusal keeps the issue failures and the
  token label.
- The workflow listing is read only when the owner switches the form to "Run workflow".

## Notes
- `frame` skipped: the roadmap item is the owner's issue #180 with its scope settled in the roadmap; nothing to
  challenge before planning.
- Owner step (from the roadmap item, not done yet): add `Actions: read and write` to `FORGE_TOKEN` and every token in
  `FORGE_EXTRA_TOKENS`; until then a dispatch fails with `forge_refused` and names the token.
- Evidence: `cockpit/evidence/workflow-broadcast-dispatch/` in the project files (compose, detail, list at 1280 and
  390 px, light and dark).
- Archived 2026-11-30: a "Run workflow" broadcast dispatches the picked workflow once per picked project, no issue, with the HTTP status and Retry on a failure.
