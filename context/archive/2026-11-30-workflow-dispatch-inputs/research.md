# Research: workflow-dispatch-inputs

## How it works today (after WD-1, master 42ea4f0)
- `src/forge/workflows.ts` `listWorkflows` reads `GET /repos/{o}/{r}/actions/workflows` (one page) and keeps the active
  ones under `.github/workflows/`. `src/broadcast/load-workflow-listing.ts` reads it for every watched project (four at
  a time) when the form first switches to "Run workflow" (`listWorkflowsAction`), never on a plain page view.
- `src/broadcast/workflow-choices.ts` merges the listing by path for the picked projects (`pickedCount`, `missing`,
  `unreadable`). It offers every active workflow, including ones without a `workflow_dispatch` trigger.
- Inputs are a `key=value` textarea parsed by `parseWorkflowInputs` in `src/broadcast/workflow-inputs.ts` (WD-1);
  `formatWorkflowInputs` is unused outside its tests. The server action `sendBroadcastAction` parses them and calls
  `sendBroadcast`, which stores one `{ path, inputs }` per broadcast (`MAX_WORKFLOW_INPUTS` 10) and dispatches the same
  inputs to every project (`src/broadcast/dispatch-workflow.ts`).
- A file's text can be read through the contents API: `src/forge/text-file.ts` `getTextFile` (base64 JSON answer,
  needs a ref). Without `?ref` the contents API reads the default branch. `Contents: read` is already a required scope
  (NFR-5), so no new permission.
- No YAML parser is a direct dependency; `yaml` 2.x is in the tree transitively.
- The e2e fake forge (`e2e/fake-forge.ts`) serves `files` (text through the contents API, base64) per repository and the
  relay projects' workflows; the memory forge used by unit tests answers 404 for unknown contents.

## What changes
- A workflow file's `on:` decides whether it is dispatchable: the scalar `workflow_dispatch`, a list holding it, or a
  map with the key (value null or `{ inputs }`). The `yaml` package parses YAML 1.2, where `on` stays a string key
  (YAML 1.1 would read it as `true`; accept that key too, defensively).
- Inputs: `type` is `string` (default), `number`, `boolean`, `choice` (with `options`) or `environment`;
  `required`, `default`, `description`. An unknown type, or `choice` without options, makes the definition invalid
  rather than guessed.
- The same workflow path can declare different inputs per project: the union, first project's definition per key, a
  count of projects declaring each key. At dispatch time a project gets only the inputs it declares; the per-project
  filter needs that project's definition, read once more right before the dispatch (one GET); when it cannot be read
  the inputs go as stored and the forge decides (422 shows as today).

## Unknown resolved
- When definitions are read: together with the workflow list at the switch to "Run workflow" (one more GET per active
  workflow per watched project, four projects at a time), kept for the page's life in the form's state; the server
  action re-reads only the chosen workflow in the chosen projects to validate. A full read for 30 projects with ~5
  workflows is ~180 GETs, under 4% of a 5000/h budget and only on demand, so NFR-2's scan budget is untouched. A
  head-SHA cache would cost one more read per project to learn the SHA; not worth it.

## Risks
- WD-3 runs in parallel and owns `send-row.tsx`, `send-status.tsx`, `runs.ts`, `broadcasts.ts` and a migration; WD-2
  touches `dispatch-workflow.ts` lightly (the filter) and the e2e fixtures. Merge conflicts there are textual only.
- Text from watched repositories (names, descriptions, options) is rendered as React text only.
