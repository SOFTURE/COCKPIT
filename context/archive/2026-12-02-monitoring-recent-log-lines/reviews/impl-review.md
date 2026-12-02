# Implementation review: monitoring-recent-log-lines

Reviewed 2026-12-02 against plan.md, change.md and the roadmap's binding tab spec. Mode: autonomous.

## Checks
- Plan drift: none. Every Phase 1 and 2 step is in the diff; MON-1's route now calls the shared guard, its tests are
  unchanged and green.
- Spec: section under the chart, newest first, at most 50, time in the app's time zone, level, `service_name`, message
  one line and opened whole, Explore link on the same selector and window, same `?window=`, 60 s visible refresh,
  code-only failures, an empty state, copy in en and pl, fictional fixtures.
- Security: the route checks the session first and the watched project before any read; the token stays on the server
  (unit test asserts it is not in the answer); failures carry codes only.
- Tests: every MON-2 unit requirement (query body with range/limit 50/backward, frames to lines, the cut, every failure
  code, the Explore link) and e2e (list, open row, Explore, refresh on Playwright's clock, 7 days, empty, no folder,
  layout at 1280/390, the route without a session). e2e uses web-first assertions and `expectLayout`.
- Evidence inspected at 1280/390 in light and dark: rows readable, badge in the right column on desktop and under the
  summary on a phone (the theme's FoldRow standard), no sideways scroll.

## Findings
- F-1 (warning, fixed): the row time first forced a 24-hour clock while "Updated" and the details table follow the
  locale; now all three follow the locale.
- F-2 (suggestion, accepted as is): the two sections run their own 60 s intervals; both start on mount, so they read
  together. A shared tick would be a refactor of MON-1's section for no visible gain.

## Decisions (auto)
- F-1 fixed before the commit; F-2 left as is.
