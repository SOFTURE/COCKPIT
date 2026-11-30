---
change_id: workflow-dispatch-inputs
title: "The form offers only runnable workflows, with typed inputs"
status: archived
archived_at: 2026-11-30
roadmap_item: WD-2
branch: claude/project-thread-dha7i5
created: 2026-11-30
updated: 2026-11-30
---

## Intent
After the owner picks projects, the workflow select lists only the workflows that declare `on: workflow_dispatch` in the chosen projects (read from each file on the default branch with the existing Contents read), grouped by path, with the count of chosen projects that have it. Picking one shows a `Field` per declared input: text for `string`/`number`/`environment`, a checkbox for `boolean`, a select for `choice` with its `options`, marked required, pre-filled with the `default`, and the input's `description` as its hint. When the chosen projects declare the same workflow with different inputs, the form shows the union and marks inputs that some projects do not declare (they are sent only where declared). The server action validates against the same definitions before any dispatch (required, choice options, boolean). A workflow file that does not parse is listed as not runnable with its path, never guessed. The parsed text comes from the watched repositories: shown as text, never as markup or instructions.

## Context
Taken from the backlog of the queued roadmap workflow-dispatch when the owner promoted it to work (cockpit issue
#190, 2026-11-30); the prepared entry is kept next to this file as `backlog-input.md`.

The roadmap item (workflow-dispatch), verbatim:

### WD-2: The form offers only runnable workflows, with typed inputs
- **Change ID:** `workflow-dispatch-inputs`
- **Status:** ready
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
- Owns (exclusive while it runs): `src/forge/workflows.ts` (dispatch definition), `src/broadcast/workflow-inputs.ts` (new: parse and validate), `src/broadcast/broadcast-form.tsx`, `app/(app)/broadcast/actions.ts`, `app/(app)/broadcast/page.tsx`, `package.json` (a YAML parser as a direct dependency, `yaml` recommended), `messages/en.ts`, `messages/pl.ts`, `tests/**`.
- Prerequisites: WD-1
- Follow the roadmap's binding layout rule and test rule; evidence at 1280 and 390 px, light and dark, through
  `softure-evidence`, never in git.
- Toward watched repositories COCKPIT writes only cockpit issues and workflow dispatches the owner ordered (AGENTS.md,
  PRD v4 NFR-7).
