# Implementation review: forge-rows-show-github-mark

Verdict: approve (auto).

- Plan drift: none. `getForgeRowLink(href, hint)` (`src/shell/forge-row-link.tsx`) gives the theme's `external` look
  with `GitHubIcon`; `RunRow`, `MergeRow`, `ReleaseRow` and `FiredIssueRow` spread it; `ExternalRowLink` is deleted;
  no CSS override, no vendored SVG.
- Correctness: a run without an address still renders no link and no icon; the hint comes from `forgeLink.hint` (en
  and pl), so a Polish screen reader hears Polish; the theme sets `target="_blank"` and `rel="noreferrer"`.
- Finding (suggestion, accepted): the guard in `expectListEntryRows` now also holds every in-app row's chevron to the
  same 16 px box 8 px from the right edge; the full suite passed with it, so no list deviates today.
- Tests: unit `tests/shell/forge-row-link.test.tsx` (7, red first), updated markup tests (doctor, history facts,
  badges, fired issue name); e2e `project-history.spec.ts` checks every History tab at 1280 and 390 px, the guard runs
  in every `expectListEntryRows` call (21 calls, 13 specs).
- Evidence looked at: History CI and Merges before (chevron) and after (GitHub mark in the chevron's place), fired
  issues, light and dark, 390 and 1280.
