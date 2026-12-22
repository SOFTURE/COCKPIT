# Plan review: review-round-8

- Preferring a 401 over a 404 in the token router would make a public repository without a state file read as a token
  problem. Asking for the repository itself avoids that.
- A repository that cannot be asked about (5xx) must not read as lost access. It reads as "no answer".

Verdict: ready.
