# Plan review: retry-only-watched

- The view must not take the watched list from the scan's reads: a project added a moment ago has none, and its Retry
  would vanish until the next scan. The plan uses `findRepositories`. Kept.
- Failure texts end with "then retry"; without a line of its own the row would ask for something it does not offer.
  The plan adds the line. Kept.
- The refusal comes after the sender/admin check, so it tells a teammate nothing new about another member's send.

Verdict: ready.
