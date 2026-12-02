# Implementation review: page-status-beside-actions

Verdict: approve (auto).

- Plan drift: none. `PageLayout` takes `status`; pages without it render the theme header as before (tested); the
  project page passes its read line as `status`.
- Correctness: the actions keep their 8 px gap (same `gap-2` as the wrapper they replace); the access-check badge
  still shows only on missing permissions; `RepositoryStatus` and `ReadStatus` are unchanged components.
- Phone: at 390 px the status wraps under the buttons, right-aligned, no sideways scroll (e2e and screenshots).
- Tests: three unit tests (two red first), one e2e layout check at both widths.
- No copy, data or migration change. No findings.
