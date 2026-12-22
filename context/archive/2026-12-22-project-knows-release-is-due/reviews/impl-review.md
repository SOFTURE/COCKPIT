# Implementation review: project-knows-release-is-due

- The diff matches the plan: one rule, one setting, one place that builds a row. No forge read, permission, dependency,
  screen, message or MCP field was added.
- Tests fail when the rule is broken: `>=` turned into `>` fails 5 of them, dropping the check for an unread comparison
  fails 1. The regression test compares the whole row with and without a due release.
- `RELEASE_DUE_DAYS=0` was tried on the real configuration: it refuses to load and names the variable and its bounds.
- F1 (note, accepted): `awaitingRelease` (#370, from the state) and `releaseDue` (from the forge) can disagree until RF-3
  moves the row's line to the same facts. Nothing shows `releaseDue` before that.

Verdict: approved, no open finding.
