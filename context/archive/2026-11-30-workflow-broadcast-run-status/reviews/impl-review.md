# Impl review: workflow-broadcast-run-status

Verdict: approve (auto). Reviewed eb49970 against plan.md.

## Findings
1. Suggestion, `refreshDispatchRuns` falls back to run id `0` when neither the send nor the read names one. It cannot
   happen (a stored id is read by itself, a matched run is filtered to have an id), so the fallback only satisfies
   the type. **Decision:** accepted as is.
2. Suggestion, a dispatch whose run is already `missing` is never read again, even if the forge shows a run later
   (a queue backed up for over 30 minutes). **Decision:** accepted: the row says "No run found" with the dispatch
   time and the link to the project's Actions is one click away; reading forever costs budget for every lost run.
3. Warning, the scan's refresh runs after the project's facts are recorded, so a rate limit during it pauses the scan
   with the project's facts kept, and the next scan reads the project again. **Decision:** accepted: the same as
   every other read the scan makes.
4. No drift from the plan: migration 0018, storage, forge reads (GET only, NFR-7 untouched), the refresh in the
   scan, the view and the summary, the shared `RunResultBadge` now used by the project history and the send row.

## Tests
- Unit: matcher (stored id wins, earliest after, older, other event, other workflow, clock skew, two close dispatches,
  a held run skipped), completed not read again, missing after 30 minutes, 7-day window, failed read, rate limit,
  status mapping; migration backfill and checks; view states with exact text, tone and link; summary.
- E2e (`e2e/broadcast-workflow.spec.ts`): queued after the dispatch, running after a scan, failed after the run
  finished and a scan, counts on the detail page and the Sent tab, at 1280 and 390 px.
