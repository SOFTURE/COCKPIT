# Plan review: forge-write-refusal-log

Verdict: approved, no findings.

- The plan matches #303: the cause is the per-token error log inside the inner client; a write is never sent twice
  (the router's `MOVE_ON` set and its "may have been taken" rule are unchanged).
- A truly refused write stays an error: the router logs the final refusal; `unavailable`, `invalid_answer` and
  `rate_limited` stay at error in the client and the router does not log them again (no double count).
- Every caller builds clients through `forge-access.ts` → `createTokenRouter`, so dropping the one-client shortcut
  keeps a single-token setup's refusals at error.
- The test is red without the fix: today the inner client prints `forge write failed` on the first token's 403.
