# Plan review: review-round-5

Verdict: approved.

- The run filter drops only runs whose head repository is another one, or gone with a pull request event.
- A stored release without its instant (written before this change) flags no drift until the next scan.
