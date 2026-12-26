# Implementation review: phone-menu-closes-on-choice

Verdict: approved, no open findings.

- Matches the plan. Both new tests failed on the unfixed build with the sheet still open and pass after the fix.
- 21 e2e tests of the menu, the dialogs and the scheduled list are green, 2175 unit tests, typecheck and lint.
- On a desktop nothing changes: no sheet is open there.
