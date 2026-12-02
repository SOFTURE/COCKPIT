---
change_id: health-row-in-production
title: "The Production tab shows the health as one label and value row, like its Source and Log errors rows"
status: impl_reviewed
roadmap_item: null
branch: claude/project-thread-ltz075
created: 2026-12-02
updated: 2026-12-02
---

## Intent
On a project's Production tab the health reads "Health: Healthy" on one row of the same detail table as the Source and
Log errors (24 h) rows, instead of a bold heading with the badge and its hint stacked under it.

## Context
`HealthDetails` (`src/adapters/observability/health-chip.tsx`) renders a `Health` heading, the badge on its own line,
the hint as a paragraph, and then a `DetailTable` with the Source and Log errors rows. The owner asked (2026-12-02) to
lay it out as "Health: Healthy", consistent with the other label/value rows.

## Constraints
- Copy only through the message dictionaries; no new strings are needed.
- The block keeps its region name (`aria-label` "Health") and its `data-*` hooks, so the e2e and other readers keep working.
- No release, tag, publish or deploy.

## Notes
- Research and frame skipped: a layout change inside one component, its code and tests read in the session.

## Decisions (auto)
- The visible "Health" heading goes: the first row's label already says "Health", and a heading above a row with
  the same word would repeat it. The section stays a labelled region.
- The hint (e.g. "None of its alert rules (5) is firing.") stays next to the badge in the same row, muted, as the
  Log errors row already shows its unknown reason.
