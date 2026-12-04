# Plan review: forge-rows-show-github-mark

Verdict: approve (auto).

- Scope matches `change.md`: the theme's external look only, no CSS hiding, no vendored SVG; the inventory (run rows,
  merges, releases, fired issues) is complete (research: no other `ListEntry` leaves the app).
- Finding (warning, accepted): a wrapper component would break the CT-26 source test that reads `<ListEntry` in the row
  files; the plan uses a props helper.
- Finding (warning, accepted): the theme's default hint is English; COCKPIT runs in Polish, so the hint comes from the
  app's messages.
- Finding (suggestion, accepted): the app-wide guard lives in `expectListEntryRows`, which 13 specs already call, so a
  new forge row that skips the helper fails CI without a new spec per page.
- Finding (warning, accepted): box reads stay inside `toPass` / `expectLayout` (`cockpit-e2e-helpers`).
- Test gaps checked: a run without an address (no link, no mark), the doctor row, Polish hint.
