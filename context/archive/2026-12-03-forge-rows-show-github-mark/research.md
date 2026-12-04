# Research: forge-rows-show-github-mark

## Today (master 09e2464)
- Every list row that opens the forge passes `linkComponent={ExternalRowLink}` (`src/shell/external-row-link.tsx`, an
  `<a>` with `target="_blank" rel="noreferrer"`) to the theme's `ListEntry`, which still draws its `ChevronRight`:
  `src/shell/run-row.tsx` (History CI, Quality review, Doctor; no link when the run has no address),
  `src/project-page/history/history-sections.tsx` `MergeRow`, `ReleaseRow`, `src/routines/fired-issue-row.tsx`.
- No other `ListEntry` leaves the app: every other row with `href` uses `AppLink` (project page roadmaps, deploys,
  actions and broadcast lists).
- `tests/shell/list-entry-rows.test.tsx` requires `<ListEntry` and its import in `history-sections.tsx` and
  `fired-issue-row.tsx`: the forge look must stay a prop of `ListEntry`, not a wrapper component.
- e2e: `e2e/project-history.spec.ts` checks the CI, merges and doctor lists through `expectListEntryRows`
  (`e2e/expect-list-entry-rows.ts`, 13 specs use it); `e2e/routines.spec.ts` the fired issues. The fake forge's web
  addresses are on `https://forge.example.test/...`.

## theme-notion 0.51.0 (installed; SOFTURE/AI#1634 closed)
- `ListEntry` `external?: boolean | { icon?, label?, hint? }`: with `href`, the link gets `target="_blank"` and
  `rel="noreferrer"` (also through `linkComponent`), `icon` replaces the chevron inside
  `[data-slot=list-entry-arrow][data-external]` (`*:size-4`, muted colour), and `<span class="sr-only"> (hint)</span>`
  follows the title. The default hint is English only (`opens in {label}, new tab`), so the app passes its own copy.
- `GitHubIcon` (`data-slot="github-icon"`, `currentColor`, `aria-hidden`).
- The changelog asks apps to drop their `target`/`rel` wrapper around `linkComponent`: `ExternalRowLink` goes.

## Risks
- The mark must sit in the chevron's box: the theme draws both in the same span (`h-5`, `size-4`), so the box is the
  same by construction; e2e measures it.
- The hint needs Polish copy: one key in `messages/*.ts`.
