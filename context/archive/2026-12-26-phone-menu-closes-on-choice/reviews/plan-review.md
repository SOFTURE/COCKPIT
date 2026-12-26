# Plan review: phone-menu-closes-on-choice

Verdict: approved, no open findings.

- Both kinds of menu links are covered by one component; the footer's Log out leaves the app and needs nothing.
- Considered and dropped: closing the sheet through `history.back()` for the current page. It would work around the theme in
  this repository; the gap goes to SOFTURE/AI instead.
