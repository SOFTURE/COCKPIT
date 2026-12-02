---
change_id: doctor-run-as-row
title: "The doctor's run is a list row like every other run"
status: archived
roadmap_item: null
branch: claude/project-thread-w8kos3
created: 2026-12-02
updated: 2026-12-02
archived_at: 2026-12-02
---

## Intent
A project's history Doctor tab shows the doctor's run on the head of the main branch as one list row, the same row the
CI and quality-review tabs draw for a run: what it is on the left ("Latest commit on the main branch"), the result badge
("Passed", "Running", "Failed") in the right column, and the whole row opens the run on the forge. The loose sentence
badge and the separate "Open the run" link under it go away. A failing doctor lists its findings under that row as
before. The run row becomes one shared component (`src/shell/run-row.tsx`) that the CI, quality-review and doctor tabs use.

## Context
The owner reported (screenshot of the Doctor tab, 2026-12-02 17:54Z) that the section "looks awful": a heading, a green
badge holding a whole sentence ("Doctor passed on the head of the main branch."), and a loose "Open the run" link under
it, unlike every other history tab, which shows runs as rows with the state on the right.

## Constraints
- Owns: `src/project-page/history/history-sections.tsx`, `src/shell/run-row.tsx`, `messages/en.ts`, `messages/pl.ts`
  (the `projectHistory` doctor keys only), `e2e/project-history.spec.ts` (the doctor assertions), tests for the row.
- A parallel thread reworks the project page header and moves Monitoring into a tab: stay out of the page header and
  `project-page-sections.tsx`.
- UI standard (owner rule): the run row is a shared component; rolling the same "a run is a row that opens it" rule out
  to the other loose "Open the run" links (error tab, broadcast send row, deploy details) goes as separate items.
- Every CI job green before the merge; no release, tag, publish or deploy.

## Notes
- `frame` skipped: a visual fix the owner asked for with a screenshot; the outcome is not in doubt.

## Done
- `doctor-run-as-row`: the history's Doctor tab shows the doctor's run as the shared run row (title, Passed / Running / Failed badge on the right, the row opens the run), the same row the CI and quality-review tabs draw; the sentence badge and the loose "Open the run" link are gone; archived in `archive/2026-12-02-doctor-run-as-row/`
