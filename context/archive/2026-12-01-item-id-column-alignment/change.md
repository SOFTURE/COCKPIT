---
change_id: item-id-column-alignment
title: "Lines under a roadmap item start where its text starts, not under its ID"
status: archived
roadmap_item: null
branch: claude/project-thread-bnkobl
created: 2026-12-01
updated: 2026-12-01
archived_at: 2026-12-01
---

## Intent
Every row that leads with a roadmap item's ID tag lays out in two columns: the ID in a fixed column and everything
else (the outcome, the status detail, the "Open the change" link, the "since" date) in the column beside it. A line
under the title starts exactly where the title's text starts, never under the ID tag. One shared component carries
this rule, used by the project page's active roadmap and by the roadmap view.

## Context
The owner reported (screenshot, item RMA-9 on a project's active roadmap) that the "Open the change" link sits under
the ID badge while the item's text starts to the right of it: the row looks crooked.

## Constraints
- One shared component for every ID-led row (owner rule: a UI fix is a standard applied app-wide).
- No change to texts; no release, tag, publish or deploy.
- Parallel pull requests #203–#206 touch other parts of `project-page-sections.tsx`; keep this edit inside
  `RoadmapItemRow` and the `ItemIdBadge` export.

## Notes
- Frame skipped: a visual fix the owner asked for with a screenshot; the outcome is not in doubt.
