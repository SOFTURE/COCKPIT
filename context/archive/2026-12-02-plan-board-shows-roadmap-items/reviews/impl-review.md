# Implementation review: plan-board-shows-roadmap-items

Verdict: approve (auto).

- Drift from the plan: none in scope. Two layout changes after looking at the 1280 px screenshots: the roadmap header
  shows the repository's name and the roadmap's title on two lines (full `owner/name` in its title and the card's
  details), and the roadmap link sits on the header's chip line instead of a right column, because a column is about
  170 px wide. The card stacks the ID tag over the outcome instead of `ItemIdColumns` for the same reason.
- Correctness: promotion beats pick, the active roadmap's not-started items go to Sent, carried and dropped are left
  out, `done_code` shows the deploy chip; covered by `tests/plan/*`.
- Data: reads only the scan's stored state and issues; no forge call per page view.
- Tests: unit (place, build, view markup), e2e `plan.spec.ts` (every column, fold, filter, dialog, 1280 row layout in
  light and dark, 390 tabs and no sideways scroll). The navigation order is updated in its unit test and
  `sign-in.spec.ts`.
- Finding (warning, fixed): at 390 px the tab bar widened the page (its grid item had no `min-w-0`); fixed and covered
  by `expectNoSidewaysScroll`.
- Finding (suggestion, filed): theme gaps worked around with classes, filed as SOFTURE/AI#1609 (Badge that wraps) and
  SOFTURE/AI#1610 (FilterChip touch size).
