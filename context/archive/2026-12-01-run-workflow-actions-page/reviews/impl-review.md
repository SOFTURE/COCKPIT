# Implementation review: run-workflow-actions-page

Verdict: approve (auto).

## Findings
1. Suggestion, `scheduled` sends are issue broadcasts only, so their links use `getBroadcastPath("issue", …)`; a
   future scheduled workflow run needs the task's kind there. Not needed now (no scheduled runs exist). Deferred.
2. Suggestion, the MCP send tool still builds `/broadcast/<id>`: it sends messages only, so the link is right; a
   run reached through it would redirect anyway. No change.
3. Suggestion, the Runs list keeps the "Run workflow · <file>" badge although the page already says it is about
   runs; kept because it names the file. The owner will refine the view later. No change.

## Checked
- Drift from plan: none. Every Progress item ticked with its SHA and evidence.
- No migration, no new forge write (NFR-7), retry and delete revalidate both pages.
- Tests: navigation order, `getBroadcastPath`, both form markups (message-only Broadcast, run form), page-layout
  wrapper; e2e on `/actions` (send, detail, runs list, run status refresh, redirect, Broadcast without the switch,
  390 px), Polish copy on `/actions` and `/actions?tab=runs`.
