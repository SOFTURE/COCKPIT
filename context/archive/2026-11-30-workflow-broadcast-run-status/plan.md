# Plan: workflow-broadcast-run-status

## Approach
1. Migration `0018_add_broadcast_send_run.sql`: `broadcast_sends.dispatched_at` (backfilled from `updated_at` for
   `dispatched` sends, required for them by a CHECK), `run_status` (`queued | running | completed | missing`),
   `run_conclusion`, `run_checked_at`; a partial index on `(repository_key, dispatched_at)` for dispatched sends.
2. Storage (`modules/projects/broadcasts.ts`): `markSendDispatched` stores `dispatched_at` and clears the run state;
   `findRecentDispatches(db, key, since)` lists a project's dispatched sends with their workflow path;
   `recordDispatchRun` and `recordDispatchRunMissing` write the run without touching `updated_at`.
3. Forge (`src/forge/runs.ts`): `event` and `head_branch` in `runSchema`; `getRun(client, owner, name, id)`;
   `getDispatchRuns(client, { owner, name, workflowFile, ref, since })`; `toRunResult` shared by `summarizeRun`.
4. `src/broadcast/refresh-dispatch-runs.ts`: per project, the open dispatches in dispatch order; a known run is read
   by id, an unknown one is matched (same workflow file, `workflow_dispatch`, created at or after the dispatch minus
   60 s, earliest first, not held by another send); 30 minutes without a match marks it `missing`; a failed read is
   left for the next scan; `rate_limited` pauses the scan. Called by `scanProject` after the project's facts.
5. View: `SendView.dispatch.run` (`looking | queued | running | passed | failed | cancelled | missing`, with its URL);
   `BroadcastView.runCounts`; one summary function for both pages (issue broadcasts unchanged, workflow broadcasts
   "{passed} passed · {running} running · {failed} failed", cancelled added when any).
6. UI: a shared `RunResultBadge` (`src/shell/run-result-badge.tsx`) with the CT-18 run looks, used by the project
   history and by the send row (beside the send state). Messages in `en` and `pl`.

## Key decisions
- A dispatch whose run id is known but not yet read shows "Queued" (the forge just created it).
- `missing` counts as failed in the summary (the owner has to look); a failed dispatch counts as failed too; sending,
  looking, queued and running count as running.
- No new write toward the forge: only GET reads are added (NFR-7 unchanged).

## Phase 1: Run status per dispatch
- Files: the migration, `modules/projects/schema.ts`, `modules/projects/broadcasts.ts`, `src/forge/runs.ts`,
  `src/broadcast/refresh-dispatch-runs.ts` (new), `src/scan/scan-projects.ts`, `src/broadcast/build-broadcast-view.ts`,
  `src/broadcast/broadcast-summary.ts` (new), `src/broadcast/send-row.tsx`, `src/shell/run-result-badge.tsx` (new),
  `src/project-page/history/history-sections.tsx`, `app/(app)/broadcast/page.tsx`, `app/(app)/broadcast/[id]/page.tsx`,
  `messages/en.ts`, `messages/pl.ts`, `e2e/fake-forge.ts`, `e2e/broadcast-workflow.spec.ts`, `tests/**`.
- TDD for the matcher and the refresh; test-after for the view and the e2e.
- Done when: the tests named by the roadmap item pass; every gate and the full e2e are green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Run status per dispatch

#### Automated
- [x] 1.1 Migration and storage: dispatch time, run columns, recent dispatches of a project — eb49970
- [x] 1.2 Forge reads: a run by id, a workflow's dispatch runs, `event` in the schema — eb49970
- [x] 1.3 Refresh: stored id wins, earliest-after match, older/other workflow/other event ignored, completed not read again, missing after 30 min, rate limit pauses the scan — eb49970
- [x] 1.4 View and summary: each run state with exact text and link, counts per broadcast, shared run badge — eb49970
- [x] 1.5 E2e: a dispatched send shows its running run, after a scan its failed conclusion, at 1280 and 390 px — eb49970
- [x] 1.6 Gates green: typecheck, lint, unit, e2e — eb49970 (verified by agent: typecheck, lint, 1186 unit, full e2e 141 passed)

#### Manual
- [x] 1.7 Screenshots at 1280 and 390 px, light and dark, of the detail page and the list inspected (evidence store) — eb49970 (verified by agent: cockpit/evidence/workflow-broadcast-run-status/01-dispatch-queued, 02-dispatch-runs, 03-list-run-counts at 1280/390 light/dark)
