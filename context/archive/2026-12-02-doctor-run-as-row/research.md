# Research: doctor-run-as-row

## Today
- `src/project-page/history/history-sections.tsx` → `DoctorBody`: `ok` and `pending` render a `ResultBadge` carrying the
  whole sentence (`doctorOk` / `doctorPending`) and a `RunLink` paragraph ("Open the run") under it. `failing` renders
  the same sentence badge (`doctorFailing`), the findings `RowList` (theme `List` + `ListEntry`), the "more findings"
  line and the same loose `RunLink`. `missing` is one muted line.
- The CI and quality-review tabs draw each run with a private `RunRow`: `ListEntry` with `href` + `ExternalRowLink`
  (the whole row opens the run), title "started {time}", `RunResultBadge` (shared, `src/shell/run-result-badge.tsx`) in
  the status slot, inside `RowList` (`List density="roomy"`, `border-y`).
- `DoctorFindings` (`build-history.ts`): `missing` | `ok {url}` | `pending {url}` | `failing {url, findings, total}`;
  `url` may be null.
- Copy: `projectHistory.doctorOk/doctorPending/doctorFailing/openRun` are used only by `DoctorBody`/`RunLink`.
  `overview.doctorOk` etc. are different keys (overview rows) and stay.
- Tests: `e2e/project-history.spec.ts` asserts the failing sentence and the "Open the run" link on the doctor tab;
  `e2e/polish.spec.ts` visits `?tab=doctor` in Polish (no English phrases). No unit test renders `DoctorBody`.
- Open PR #252 edits `e2e/project-history.spec.ts` (splits long flows): merge master in before the merge if it lands
  first.

## SOFTURE modules
- `@softure-ai/theme-notion` `List`/`ListEntry`/`ResultBadge` already cover the row; no gap.

## Risks
- `ListEntry` with `href: undefined` (a run without a URL) renders a plain row: the CI rows always have a URL, the
  doctor's may not; checked in the theme: `href` is optional.
