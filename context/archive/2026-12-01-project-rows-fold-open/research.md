# Research: project-rows-fold-open

## Today
- `app/(app)/projects/page.tsx` renders `ProjectGroupSections` (theme `List`, `density="roomy"`) with one
  `OverviewRow` (`src/overview/overview-row.tsx`) per project.
- `OverviewRow` is the theme's `ListEntry` (a stretched link to `/projects/<name>`): the status and drift chips in the
  right column; under the name the broken reasons, one chip line (`data-row-chips`) and "Read <time>".
- Chips: roadmap (`describeRoadmap`, plus the title), queued, changes, waiting (orange when unanswered), release
  (`describeRelease`, version and date), `DoctorChip` (link to the run, codes in the hint), `HealthChip`, `WakeChip`,
  two `RunChip`s (CI, quality review) with the time and links to the run and the pull request.
- Wording lives in `src/overview/describe-overview-row.ts`, shared with the terminal (`src/cli`) and MCP; tones in
  `src/status/state-colors.ts` (`getRunTone`: no run is muted).

## Theme building blocks (`@softure-ai/theme-notion` 0.43)
- `FoldRow`: a native `<details>`; `summary` slot for an app's own summary, `status` and `actions` in a right column
  beside the summary (a control there never folds the row), `details` + `detailsLabel` render a `DetailTable` when
  open, `align="start"`, `size="touch"`, `sideLayout="inline"`. Used by the roadmap items (`src/roadmap/roadmap-view.tsx`).
- A link inside `<summary>` is interactive content: clicking it follows the link and does not fold the row.
- `FoldRow` draws its own bottom border; inside a `List` (divide-y) the item must drop it to avoid a double line.
- `app/row-layout.css` already puts a FoldRow's status and actions on one line from `md` up.

## Tests touching it
- `tests/shell/list-entry-rows.test.tsx` lists `src/overview/overview-row.tsx` as a `ListEntry` row file.
- e2e reading overview rows: `overview.spec.ts` (texts "Queued 1", "Changes 0", "Release v1.4.0 (2026-11-03)", the
  roadmap title, `expectStateInRightColumn`, `expectListEntryRows`, the title's href), `ci-from-pull-request.spec.ts`
  (links "from PR #12" and "CI failed …" in the row), `health.spec.ts`, `drift.spec.ts`, `mcp.spec.ts`,
  `project-page.spec.ts` (clicks the name link), `grouped-projects.spec.ts` (`list-entry-status`).
- Playwright `toContainText` reads `textContent`, so text inside a closed row still matches; links must be visible to
  be clicked, so the specs open the row first.

## Inbox thread
- The parallel inbox thread owns `src/inbox/*`; this change touches none of it. `FoldListRow` is generic so that
  thread or a later item can reuse it.

## Reuse
- No new package; the theme's `FoldRow`, `DetailTable`, `ResultBadge` cover it. The theme's `FoldRow` takes no class
  for its border; the app drops it from the item with a selector (no upstream issue: a list item that owns the line is
  the app's choice).
