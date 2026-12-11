# Implementation review: workflow-run-admin-only

Verdict: approved, no findings.

- Matches the plan: `sendBroadcast` refuses a workflow content unless `isSenderAdmin` is true, before the broadcast is
  saved or any send is claimed or dispatched; message broadcasts are unchanged for every caller (panel, MCP,
  scheduled tasks).
- `runWorkflowAction` calls the shared `requireAdmin()` before the form is parsed or the forge is asked, and passes
  `isSenderAdmin: true`; the message action passes `false`, so a future workflow path from it is refused by the rule.
- A teammate's Actions screen has the Runs tab only; run pages and delete-own-run are unchanged.
- The retry half of #318 is PR #324's `canRetryBroadcastSend` (workflow retry admin-only), as agreed; #318 closes once
  both are merged.
- New copy in both dictionaries and the MCP hint map (typed, so no code can miss its sentence). No secret or token in
  any log or answer.
