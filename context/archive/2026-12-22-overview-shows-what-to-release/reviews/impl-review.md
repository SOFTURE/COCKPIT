# Implementation review: overview-shows-what-to-release

- The diff matches the plan. One module counts (`unreleased-view.ts`) and one function words it; the row, the project
  page, Deploys and the CLI all call them. No forge read, permission, migration or dependency was added.
- F1 (warning, fixed): the first tool descriptions were longer than the 500 characters `@softure-ai/mcp-access` allows,
  so the app refused to start. Shortened; both languages name the new fields.
- F2 (warning, fixed): the first parity check compared a missing terminal answer with an empty object and would have
  passed on it. A missing project now fails the test.
- F3 (note, accepted): the muted "auto-deploy" badge folds into `OK: N` like every quiet state (the `CompactBadges`
  rule); the opened row says "Every merge deploys by itself".
- F4 (note, accepted): Deploys counts bumped packages instead of package-update pull requests, as the overview does, so
  an update of packages outside `@softure-ai/*` is no longer counted there.
- F5 (note, accepted): evidence shows the new state only. The state before had no tabs and no release facts.
- The new e2e ran green four times in a row on a server and database of its own.

Verdict: approved, no open finding.
