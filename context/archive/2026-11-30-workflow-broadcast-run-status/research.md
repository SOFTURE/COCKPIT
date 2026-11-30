# Research: workflow-broadcast-run-status

Master 42ea4f0 (2026-11-30), after WD-1 (#193, migration 0017). Research done in the thread itself (no subagents).

## How it works today
- A dispatch send ends `dispatched` through `markSendDispatched` (`modules/projects/broadcasts.ts`) with
  `dispatch_ref`, `run_id`, `run_url` (from the dispatch's `return_run_details` answer, null on a bare 204) and
  `updated_at` as the dispatch time. Nothing reads the run afterwards.
- `src/forge/client.ts` asks every dispatch with `return_run_details: true`; the fake forges (`e2e/fake-forge.ts`,
  `tests/support/memory-forge.ts`) answer 200 with `workflow_run_id` and `html_url`.
- `src/forge/runs.ts`: `runSchema` has no `event` and no `head_branch`; `summarizeRun` maps a run to
  `passed | failed | cancelled | running` with the overview's sets (CT-18). No read of one run by id.
- The scan (`src/scan/scan-projects.ts`, `scanProject`) reads per project the state, cockpit issues, forge facts,
  answer closures and adapters, then records them; the budget check runs before each project
  (`secondsUntilBudgetRefills`), a `rate_limited` answer pauses the scan.
- The broadcast views (`build-broadcast-view.ts`) give each send a `dispatch` `{ ref, at: updatedAt, runUrl }`; rows
  (`send-row.tsx`) show "Dispatched on <ref> <time> · Open the run"; both pages count "{sent} sent · {done} done ·
  {failed} failed" for every kind.
- The run badge look (passed success, failed danger, cancelled and running muted) lives privately in
  `src/project-page/history/history-sections.tsx` (`RUN_LOOKS`).

## Answers to the unknowns
- Refresh path: the scan's main-branch runs read (100 newest of every workflow, on the default branch) would miss a
  run on a busy repository and gives no `event` filter. Taken: one read per open dispatch, `GET
  /actions/runs/{run_id}` when the run is known (the normal case on github.com, `return_run_details`), else `GET
  /actions/workflows/{file}/runs?event=workflow_dispatch&branch=<ref>&created=>=<time>`. Only sends at most 7 days old
  whose run is not completed and not given up are read, inside NFR-2's budget (the scan's budget check still runs
  before each project, and a `rate_limited` read pauses the scan as every other read does).
- Dispatch time: `updated_at` is also the takeover guard, so the dispatch time gets its own column `dispatched_at`
  (backfilled from `updated_at` for the dispatched sends WD-1 stored).
- "No run found": a send without a run keeps being searched; once a search made at least 30 minutes after the dispatch
  finds nothing, the send is marked `missing` and is not read again. Before that it shows "Looking for the run".

## Risks
- Two dispatches of one workflow in one project close together: the earliest-after rule, applied in dispatch order and
  skipping run ids another send of the project already holds, pairs them in order; a stored run id wins.
- Clock skew between COCKPIT and the forge: the search takes runs created up to 60 s before the stored dispatch time.
