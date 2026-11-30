---
change_id: workflow-broadcast-run-status
title: "Each dispatch shows the run it started"
status: archived
archived_at: 2026-11-30
roadmap_item: WD-3
branch: claude/project-thread-2ihc0m
created: 2026-11-30
updated: 2026-11-30
---

## Intent
Each `dispatched` send shows the run it started: a link to the run, its status (queued, running, completed) and conclusion (passed, failed, cancelled, as the overview names CI results). The run is the one WD-1 stored (`workflow_run_id`) or else the first run of that workflow path with `event = workflow_dispatch` on the dispatched ref created at or after the dispatch time (minus a small clock skew). The scan refreshes the runs of sends not yet completed (at most 7 days old) with one runs read per project it already makes, plus one run read per open dispatch; a run not found after 30 minutes shows "No run found" with the dispatch time. The detail page and the list's per-broadcast summary count runs passed / failed / running.

## Context
Taken from the backlog of the queued roadmap workflow-dispatch when the owner promoted it to work (cockpit issue
#190, 2026-11-30); the prepared entry is kept next to this file as `backlog-input.md`.

The roadmap item (workflow-dispatch), verbatim:

### WD-3: Each dispatch shows the run it started
- **Change ID:** `workflow-broadcast-run-status`
- **Status:** ready
- **Outcome:** each `dispatched` send shows the run it started: a link to the run, its status (queued, running,
  completed) and conclusion (passed, failed, cancelled, as the overview names CI results). The run is the one WD-1
  stored (`workflow_run_id`) or else the first run of that workflow path with `event = workflow_dispatch` on the
  dispatched ref created at or after the dispatch time (minus a small clock skew). The scan refreshes the runs of
  sends not yet completed (at most 7 days old) with one runs read per project it already makes, plus one run read per
  open dispatch; a run not found after 30 minutes shows "No run found" with the dispatch time. The detail page and
  the list's per-broadcast summary count runs passed / failed / running.
- **Prerequisites:** WD-1
- **Touches (estimate):** `src/forge/runs.ts` (`event` in `runSchema`, a run by id), `src/scan/forge-facts.ts` or a
  new `src/broadcast/refresh-dispatch-runs.ts` called by the scan handler, `modules/projects/broadcasts.ts` (run
  columns), `modules/projects/migrations/<next>_add_broadcast_send_run.sql`, `src/broadcast/build-broadcast-view.ts`,
  `src/broadcast/send-row.tsx`, `src/broadcast/send-status.tsx`, `messages/en.ts`, `messages/pl.ts`, `tests/**`, the
  broadcast e2e.
- **Size:** M
- **Unknowns:**
  - Whether the refresh rides the scan's existing runs read (main-branch runs, 100 per page) or reads
    `GET /repos/{o}/{r}/actions/workflows/{file}/runs?event=workflow_dispatch&created=>=<time>`; recommended: the
    latter, only for sends with an open run, inside NFR-2's budget. (owner: research; blocks: no)
- **Tests:** matching: a run before the dispatch is ignored, the first after it is taken, a stored run id wins, a
  different workflow path or event is ignored; status mapping; a completed run is not read again; "No run found"
  after 30 minutes; the migration; view tests of each status with exact text and link; e2e with the fake forge: a
  dispatched send shows its running run, after a scan its failed conclusion; at 1280 and 390 px.
- **Risk:** two dispatches of the same workflow in one project close together match the wrong run; the stored run
  id (when available) and the earliest-after rule per send in dispatch order guard it.
- **Baseline:** after WD-1 the owner opens each project's Actions tab; after: the outcome on the broadcast page.
- **PRD refs:** FR-5, FR-11, NFR-2 (#180)
- **Input:** context/changes/workflow-broadcast-run-status/change.md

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
- Owns (exclusive while it runs): `src/forge/runs.ts` (`event` in `runSchema`, a run by id), `src/scan/forge-facts.ts` or a new `src/broadcast/refresh-dispatch-runs.ts` called by the scan handler, `modules/projects/broadcasts.ts` (run columns), `modules/projects/migrations/<next>_add_broadcast_send_run.sql`, `src/broadcast/build-broadcast-view.ts`, `src/broadcast/send-row.tsx`, `src/broadcast/send-status.tsx`, `messages/en.ts`, `messages/pl.ts`, `tests/**`, the broadcast e2e.
- Prerequisites: WD-1
- Follow the roadmap's binding layout rule and test rule; evidence at 1280 and 390 px, light and dark, through
  `softure-evidence`, never in git.
- Toward watched repositories COCKPIT writes only cockpit issues and workflow dispatches the owner ordered (AGENTS.md,
  PRD v4 NFR-7).

## Notes
- frame skipped: the item, its outcome and its unknowns were shaped with the roadmap (#190); research found no reason
  to reframe.
- Archived 2026-11-30: each dispatched send shows the run it started (link, queued/running, conclusion or "No run found"), refreshed by the scan, and workflow broadcasts count their runs.
