# Plan review: workflow-run-admin-only

Verdict: approved, no findings.

- Covers the start of a workflow broadcast on every layer the issue names: the rule (next to the claim and dispatch,
  so any future caller is covered), the server action and the hidden form. MCP has no workflow send today.
- The retry half is carried by the #319 change's retry rule (agreed between the threads); this plan does not touch
  the retry path, so the two do not conflict beyond the error union and the dictionaries.
- Uses the shared `requireAdmin()`, as #307 did; the safe default of `isSenderAdmin` refuses.
- Red tests exist for each layer before the code.
