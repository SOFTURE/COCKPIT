# Implementation review: remove-node-20-actions

Verdict: approved, no open findings.

- Matches the plan: only the pins in the two workflows and the test move.
- The new test failed on the mixed checkout pins before the bump and passes after it (254 files, 2171 tests).
- `publish-cli` with setup-node v7 first runs at the next CLI publish, on the owner's word.
