# Plan review: review-round-1

Verdict: approved.

- Every important finding of round 1 has a fix at a shared point and a test; nothing else important is left out.
- The fixes keep the stored formats and the issue format readers already parse: the marker's JSON escapes decode to
  the same ids.
- Risk: pausing on removal takes a table lock that waits for a claim in flight; the claim's transaction is short.
