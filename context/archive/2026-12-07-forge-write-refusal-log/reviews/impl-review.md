# Implementation review: forge-write-refusal-log

Verdict: approved, no findings.

- Matches the plan: the inner client logs `refused`/`not_found`/`unauthorized` writes at debug; the router's `onWrite`
  logs `forge write failed` once at error when no token completed the write (method, path, status, kind, token
  label, never the token or the issue body). `unavailable`, `invalid_answer` and `rate_limited` stay at error in the
  client and are not logged again by the router.
- No second write: `onRepository`'s `MOVE_ON` rule is unchanged; a write that may have been taken is never re-sent.
- A single token now routes through the router, so its refusal is still an error (test "logs one error when the only
  token is refused").
- Tests: the production case (403 from the first token, issue created by the second) was red before the fix and is
  green after; the all-refused case asserts exactly one error line with status 403 and the token label.
