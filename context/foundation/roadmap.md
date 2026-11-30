---
project: "COCKPIT"
roadmap: workflow-dispatch
version: 1
status: ready
prd_version: 4
updated: 2026-11-30
---

# Roadmap workflow-dispatch: a broadcast that runs a workflow in the chosen projects

> Run-wide orders, read by orchestrators (not parsed):
> - Push main branch: no
> - Archive roadmap: at the end
> - Release: not ordered (no release, tag, publish or deploy without the owner's word)
> - Parallelism: 2 (WD-2 and WD-3 after WD-1; they own different files)
> - Owner at the keyboard: none (the token scope is an owner step, below)
> - Start: the owner promoted the whole roadmap to work on 2026-11-30 through cockpit issue #190, after
>   cockpit-mcp-broadcast was closed (archived in `foundation/archive/2026-11-30-roadmap.md`)
> - Source: issue #180 "Broadcast kind: run a workflow in the chosen projects", ordered by the owner on 2026-11-30
>   ("you have a new issue, take it for realization"), which is also the owner's word on the access rule it changes

## At a glance

| ID | Change | Outcome | Depends on | Mode | Status |
| --- | --- | --- | --- | --- | --- |
| **WD-1** | `workflow-broadcast-dispatch` | a broadcast of the kind "Run workflow" dispatches one chosen workflow with its inputs in every chosen project through the forge API, once per project, with the HTTP status and Retry on a failed dispatch | — | autonomous | done_code (2026-11-30; waiting: release) |
| **WD-2** | `workflow-dispatch-inputs` | the form offers only the workflows that accept `workflow_dispatch` in the chosen projects and shows one typed field per declared input (text, boolean, choice, required, default) | WD-1 | autonomous | done_code (2026-11-30; waiting: release) |
| **WD-3** | `workflow-broadcast-run-status` | each project's dispatch shows the run it started (link, status, conclusion), found by the scan and refreshed by it | WD-1 | autonomous | done_code (2026-11-30; waiting: release) |

## Order

**Goal (owner, 2026-11-30, #180).** The owner orders the same GitHub Actions workflow across many watched projects
(for example a weekly whole-repository quality review). Today that is an issue broadcast: one cockpit issue per
project, and each project's command thread dispatches the workflow itself. On one such broadcast three command threads
were stopped by the agent harness before the call reached the forge and had to be restarted by hand. The run needs no
code change, only a dispatch with inputs, so COCKPIT dispatches it itself: no issue, no routine fire.

**Owner's word on access (2026-11-30).** COCKPIT was read-only toward watched repositories except creating cockpit
issues. The owner's order on #180 adds exactly one more write: `POST /repos/{owner}/{repo}/actions/workflows/{file}/dispatches`
for a workflow the owner picked in a broadcast. AGENTS.md ("Access to watched repositories") and the PRD (v4, NFR-5
and NFR-7) record it in the same commit as this roadmap. The tokens need `Actions: read and write` for that; the owner
adds it (Owner step on WD-1). Nothing else writes: no workflow file, no rerun, no cancel.

**Framing.** Optimising for: one press replaces N command threads, with the same safety as issue broadcasts (claim
first, never twice). First proof: WD-1, a dispatch to every chosen project with its per-project result. Main risk: a
dispatch answers `204` with no run, so idempotency after a lost answer cannot look for a marker as issue sends do; WD-1
research settles it (the API's `return_run_details` answer, or treating a stale `dispatching` send as failed with a
Retry the owner presses knowingly). Depth: reuse the broadcast pipeline (`send-broadcast.ts`: claim, take over,
concurrency, failure tokens), the broadcast pages and the shared `ProjectPicker`; a new kind, never a second pipeline.

**Why this order.** WD-1 is usable alone (the owner types the workflow file and inputs, or picks the file from the
listed workflows). WD-2 makes the form safe (only dispatchable workflows, typed inputs) and WD-3 closes the loop with
the run's outcome; both build on WD-1's stored dispatch and touch different files, so they can run side by side. The
whole roadmap waits for cockpit-mcp-broadcast (CT-41 and CT-43 change `src/broadcast/send-broadcast.ts`). The queued
project-repair roadmap shares no files with it except `messages/en.ts`, `messages/pl.ts` (own blocks) and the next
migration number.

**Sizes:** S is a view change over data that exists; M adds a write, a migration or a new data path with its tests.

### Starting point
- 2026-11-30 (master 23d2ee2). Broadcasts: `src/broadcast/send-broadcast.ts` (`sendBroadcast`, `retrySend`,
  `holdSend` claims or takes over a send, `STALE_SEND_MS`, `SEND_CONCURRENCY`, `SendFailure`), storage in
  `modules/projects/broadcasts.ts` with tables `broadcasts` and `broadcast_sends` (migrations 0005, 0006, 0014: one
  send per broadcast and project, `status in ('creating','sent','failed')`, `failure`, `failure_token`, `origin`).
  Pages: `app/(app)/broadcast/page.tsx`, `[id]/page.tsx`, `actions.ts`; view `src/broadcast/build-broadcast-view.ts`,
  rows `send-row.tsx`, `send-status.tsx`, `send-row-menu.tsx`, form `broadcast-form.tsx` with the shared
  `ProjectPicker` (`src/shell/project-picker.tsx`). Scheduled tasks call `sendBroadcast` with origin `panel`
  (`src/scheduled/run-scheduled-task.ts`).
- Forge: `src/forge/client.ts` (`ForgeClient`: `getJson`, `getJsonFile`, `createIssue`, the one `post`), token routing
  `src/forge/token-router.ts` (a refusal names its token by label), runs `src/forge/runs.ts` (`runSchema` without
  `event`; `getMainBranchRuns` reads 100 runs per scan). `tests/forge/no-other-writes.test.ts` is NFR-7's guard: every
  client method called once, only the cockpit-issue POST allowed.
- Last migration `0014`; CT-41..CT-45 may take the next ones.
- No YAML parser is a direct dependency (`yaml` and `js-yaml` are only transitive).

### Lanes
| Lane | Chain | Owns | Note |
| --- | --- | --- | --- |
| A | WD-1 | `src/broadcast/send-broadcast.ts` (dispatch kind), `src/broadcast/dispatch-workflow.ts` (new), `modules/projects/broadcasts.ts`, the next migration, `src/forge/client.ts` (`dispatchWorkflow`), `src/forge/workflows.ts` (new: list), `tests/forge/no-other-writes.test.ts`, `src/broadcast/broadcast-form.tsx`, `src/broadcast/build-broadcast-view.ts`, `src/broadcast/send-row.tsx`, `src/broadcast/send-status.tsx`, `app/(app)/broadcast/**`, `README.md` (token scopes), `messages/*.ts` (own block) | after cockpit-mcp-broadcast |
| B | WD-1 → WD-2 | `src/forge/workflows.ts` (inputs), `src/broadcast/workflow-inputs.ts` (new), `src/broadcast/broadcast-form.tsx`, `app/(app)/broadcast/actions.ts`, `package.json` (YAML parser) | after WD-1 |
| C | WD-1 → WD-3 | `src/forge/runs.ts` (`event`), `src/scan/forge-facts.ts` or a broadcast refresh step, `modules/projects/broadcasts.ts` (run columns), the next migration, `src/broadcast/send-row.tsx`, `src/broadcast/send-status.tsx` | after WD-1; parallel with B |

### Slices
| Slice | Items | Size |
| --- | --- | --- |
| **1. One press dispatches a workflow everywhere** | WD-1 | 1 M |
| 2. Only runnable workflows, typed inputs | WD-2 | 1 M |
| 3. The run's outcome per project | WD-3 | 1 M |

**Layout rule (binding, every item).** The broadcast form gets a kind switch at its top ("Message" | "Run workflow",
the theme's segmented control or tabs, never a new component when one exists): "Message" is today's form unchanged;
"Run workflow" replaces the body field with a workflow field (a select of the listed workflows, WD-2 narrows it) and
the inputs (WD-1: one `key=value` per line in a textarea; WD-2: one `Field` per input). Title and the shared
`ProjectPicker` stay where they are. In the broadcast list and on the detail page the kind shows next to the title and
sender as a quiet `Badge` ("Run workflow · <workflow name>"), beside `BroadcastOriginBadge`, with the same row anatomy
as today. A send row of a dispatch shows `Dispatched` / `Failed (HTTP <status>)` with the token label as today, and
WD-3 adds the run as a link with its status (the theme `Status`, the CI colours the overview uses). Retry and Delete
keep their menu (`send-row-menu.tsx`). Theme tokens only, no new colours or sizes; the CT-25..CT-35 rule holds (one
component, applied app-wide; no screen less tidy than today's). Evidence per item: screenshots at 1280 and 390 px,
light and dark, stored with `softure-evidence`, never in git.

**Test rule (every item).** Each item names its tests below (unit, view and e2e against the fake forge); every CI job
green before its merge; master CI green after it.

Deferred ideas (not in this roadmap, each needs the owner): a scheduled task that runs a workflow broadcast (the
weekly review); dispatching a workflow over MCP (after CT-41); the optional follow-up of #180 (a cockpit issue in the
project pointing at the pull request the run produced, which stays an issue broadcast as today).

## Items

### WD-1: A broadcast dispatches a workflow in every chosen project
- **Change ID:** `workflow-broadcast-dispatch`
- **Status:** done_code (2026-11-30; waiting: release)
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

### WD-2: The form offers only runnable workflows, with typed inputs
- **Change ID:** `workflow-dispatch-inputs`
- **Status:** done_code (2026-11-30; waiting: release)
- **Outcome:** after the owner picks projects, the workflow select lists only the workflows that declare
  `on: workflow_dispatch` in the chosen projects (read from each file on the default branch with the existing
  Contents read), grouped by path, with the count of chosen projects that have it. Picking one shows a `Field` per
  declared input: text for `string`/`number`/`environment`, a checkbox for `boolean`, a select for `choice` with its
  `options`, marked required, pre-filled with the `default`, and the input's `description` as its hint. When the
  chosen projects declare the same workflow with different inputs, the form shows the union and marks inputs that
  some projects do not declare (they are sent only where declared). The server action validates against the same
  definitions before any dispatch (required, choice options, boolean). A workflow file that does not parse is listed
  as not runnable with its path, never guessed. The parsed text comes from the watched repositories: shown as text,
  never as markup or instructions.
- **Prerequisites:** WD-1
- **Touches (estimate):** `src/forge/workflows.ts` (dispatch definition), `src/broadcast/workflow-inputs.ts` (new:
  parse and validate), `src/broadcast/broadcast-form.tsx`, `app/(app)/broadcast/actions.ts`, `app/(app)/broadcast/page.tsx`,
  `package.json` (a YAML parser as a direct dependency, `yaml` recommended), `messages/en.ts`, `messages/pl.ts`, `tests/**`.
- **Size:** M
- **Unknowns:**
  - When the definitions are read: on page load for every watched project, or on demand for the chosen ones (a route
    or server action); recommended: on demand, cached per repository and head SHA for the page's life. (owner:
    research; blocks: no)
- **Tests:** the parser on fixtures: `on: workflow_dispatch` (scalar), list form, map form with inputs of each type,
  no dispatch, invalid YAML; validation of required, choice and boolean; the union across two projects with different
  inputs; an instruction inside a description stays text; e2e: pick projects, only the dispatchable workflow is
  offered, a choice input renders its options, a missing required input blocks the send; at 1280 and 390 px.
- **Risk:** reading many workflow files per page; on-demand reads for the chosen projects only, and NFR-2's budget.
- **Baseline:** after WD-1 the owner types inputs as text; after: typed fields that match the workflow.
- **PRD refs:** FR-5, NFR-2 (#180)
- **Input:** context/archive/2026-11-30-workflow-dispatch-inputs/change.md

### WD-3: Each dispatch shows the run it started
- **Change ID:** `workflow-broadcast-run-status`
- **Status:** done_code (2026-11-30; waiting: release)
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
- **Input:** context/archive/2026-11-30-workflow-broadcast-run-status/change.md

## Owner decisions and checks

## Before the next release
- [x] WD-1 Owner step: add `Actions: read and write` to `FORGE_TOKEN` and every token in `FORGE_EXTRA_TOKENS`, so
  the dispatch reaches the watched repositories (#180) — done: owner, 2026-11-30 13:46Z.

## Done
- **WD-1** `workflow-broadcast-dispatch`: a "Run workflow" broadcast dispatches the picked workflow with its inputs once in every picked project, with the HTTP status and Retry on a failed dispatch; archived in `archive/2026-11-30-workflow-broadcast-dispatch/`
- **WD-2** `workflow-dispatch-inputs`: the workflow select offers only workflows that take `workflow_dispatch` (files that do not parse named as not runnable) with one typed field per declared input, checked on the server and sent only where declared; archived in `archive/2026-11-30-workflow-dispatch-inputs/`
- **WD-3** `workflow-broadcast-run-status`: each dispatched send shows the run it started (link, queued/running, conclusion or "No run found"), refreshed by the scan, and a workflow broadcast counts its runs; archived in `archive/2026-11-30-workflow-broadcast-run-status/`

## Decisions (auto)
- Queue or revise the active roadmap → queue as `roadmap-workflow-dispatch` (cockpit-mcp-broadcast is being realised
  and its CT-41/CT-43 change the broadcast sender); the slug names why it waits (the dispatch write and its token
  scope).
- The owner's "take it for realization" on #180 → the owner's word on the access change #180 asks for; recorded in
  AGENTS.md and PRD v4 (NFR-5, NFR-7) with this roadmap, limited to dispatching a workflow the owner picked.
- Prefix → `WD` (not used by any other roadmap).
- The optional follow-up of #180 (an issue pointing at the run's pull request), scheduled workflow broadcasts and
  dispatch over MCP → deferred ideas, not items (simplest solution that meets the issue's intent).
- Order → WD-1 first, then WD-2 and WD-3 side by side (different files; the migration only in WD-1 and WD-3).
- Promotion (#190) → the main roadmap cockpit-mcp-broadcast was closed first (every row `done_code`, no open
  change, no open owner check, master CI green on a9d2a8c); all three items opened as changes in the same commit.
