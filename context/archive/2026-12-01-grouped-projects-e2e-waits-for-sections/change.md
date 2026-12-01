---
change_id: grouped-projects-e2e-waits-for-sections
title: "Grouped projects e2e waits for the group sections before reading their order"
status: archived
roadmap_item: null
branch: claude/project-thread-d61xh7
created: 2026-12-01
updated: 2026-12-01
archived_at: 2026-12-01
---

## Intent
`e2e/grouped-projects.spec.ts` ("the projects list and the watched list show one section per group, No group last,
at 1280 px") failed on master CI and passed on the same tree in its pull request (#226, duplicate #227). The order
check at Settings' watched list got `-1 < -1`: both groups were missing from the labels read. The labels are read with
`locator.evaluateAll`, which does not wait, right after `page.goto`; a list that has not rendered its group sections yet
returns `[]`. Wait for the sections before reading their order.

## Context
- Failures: https://github.com/SOFTURE/COCKPIT/actions/runs/46730388963/job/142939815610 (master 82ee71f) and
  https://github.com/SOFTURE/COCKPIT/actions/runs/46730488137/job/142940173853 (2356637).
- The same read happens on `/projects` (1280 px and the 390 px phone test); it was hidden there by the heading check
  that runs before it.

## Constraints
- The asserted order (this spec's groups in name order, No group last) stays exactly as it is; no test is skipped,
  retried or loosened, and no sleep is added.

## Notes
- research and frame skipped: the cause is read from the run log and the spec; the fix is one helper in the spec.
- Archived 2026-12-01: every order read in the spec now waits for its sections.

## Done
- `sectionLabels` polls (`expect.poll`) until the spec's two groups and No group are present, then returns the labels
  in page order; all three order reads use it.
