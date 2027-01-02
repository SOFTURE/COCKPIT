# Implementation review: ci-cost-budget

- Drift from the plan: none.
- Fixed in review: the notice's title was cut on a phone; the last read time counted projects that could not be read; the MCP
  description was over the server's 500 characters, so it was shortened as a whole.
- The Ubicloud token reaches the worker only, is sent to one fixed address and is never logged.
- Nothing writes to a watched repository or to Ubicloud; the forge client's write test still holds.
- Known limits: the invoice was tested against the provider's published API description, not a live account (no key yet); a
  runner set to Ubicloud's premium tier is estimated at the standard price; larger GitHub runners in public repositories
  count as free.

Verdict: approved.
