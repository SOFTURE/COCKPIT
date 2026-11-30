---
change_id: cli-e2e-padding-race
title: "Terminal e2e compares table cells, not column padding"
status: archived
roadmap_item: null
branch: claude/project-thread-xctol8
created: 2026-11-30
updated: 2026-11-30
archived_at: 2026-11-30
---

## Intent
`e2e/cli.spec.ts` ("the terminal prints the same overview, inbox and project as the screens") compares the checkout's
and the packed CLI's `overview` and `inbox` output on this repository's lines. `renderTable` pads each column to the
widest cell of every row, and other specs (4 workers) add and settle entries of their own repositories between the two
runs, so the same row can come out with different padding. Compare the cells instead.

## Context
- Failure: master CI on 55a179c, job e2e, second run (`--workers=4`):
  https://github.com/SOFTURE/COCKPIT/actions/runs/46400223223/job/141784464112. Expected
  `...export columns  Step...`, received `...export columns   Step...` (one more space: a wider text in another
  project's row). The first run (default workers) passed 133/133 on the same commit.
- `cli/render-table.ts`: widths are the maximum over all rows; columns are joined by two spaces.

## Constraints
- The test keeps proving the package prints the same values as the checkout (CMP-18); only padding is ignored.
- No test is skipped or loosened beyond the padding.

## Notes
- research and frame skipped: the cause is read from the run log and `renderTable`; one test helper changes.

## Done
- `e2e/cli.spec.ts` compares the checkout's and the package's overview and inbox lines cell by cell, so another
  project's wider cell no longer fails the spec under parallel workers.
