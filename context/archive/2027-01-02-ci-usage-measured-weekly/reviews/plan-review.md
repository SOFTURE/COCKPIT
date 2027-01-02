# Plan review: ci-usage-measured-weekly

- A month of runs can pass the forge's limit of 1000 and would be counted short: the script refuses it. Accepted.
- Anyone can open an issue with the finding's title in a public repository: the script looks only at issues its own
  workflow opened. Accepted.
- A budget for 7 days is wrong for a run on demand over other days: it is scaled to the days measured. Accepted, tested.

Verdict: ready.
