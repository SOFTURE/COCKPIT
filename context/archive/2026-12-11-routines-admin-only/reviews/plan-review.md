# Plan review: routines-admin-only

Verdict: approved, no findings.

- Covers every action #307 names (add, replace token, enable/disable, delete) plus Test, which uses the stored token;
  Retry stays a member's answer path, used outside the Routines tab too.
- Uses the shared `requireAdmin()`, no local variant.
- The test is red on master: today a non-admin reaches the database in every action.
- The UI change keeps the row slots, so the CT-22/CT-26 layout tests for admins stay valid.
