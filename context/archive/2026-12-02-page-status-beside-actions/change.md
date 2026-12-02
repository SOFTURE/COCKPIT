---
change_id: page-status-beside-actions
title: "A page's read status sits on its actions row, on the right"
status: archived
roadmap_item: null
branch: claude/project-thread-66ts2t
created: 2026-12-02
updated: 2026-12-02
archived_at: 2026-12-02
---

## Intent
On a project's page the read status (the "Read" badge, "Read <time>" and "State updated <date>") sits on the same row
as the History and Open the repository buttons, aligned to the right, instead of on a line of its own under them. The
row is a standard of the shared page layout (a `status` slot next to `actions`), so every screen with a status beside
its actions uses the same component.

## Context
The owner asked (2026-12-02, with a screenshot of the project page) to move the read line onto the row of the History
and Open the repository buttons, on the right side. The page renders it today as the first child of `PageLayout`
(`app/(app)/projects/[owner]/[name]/page.tsx`), under the header. The theme's `PageHeader` (@softure-ai/theme-notion
0.45) has `actions` but no slot for a status on the same row.

The same message asked for Monitoring as a tab of the project page: it already is one (MON-1, `project-tabs.ts`, shown
after Production while Grafana is configured); production runs v2026.12.02, which predates it, so it appears with the
next deploy. Nothing to build for it here.

## Constraints
- Every UI fix is a shared standard: the slot lives in `src/shell/page-layout.tsx`, not in the one page.
- The missing slot in the theme's `PageHeader` is filed as SOFTURE/AI#1625; the local slot composes the theme's `actions`
  and does not fork the header.
- Other screens with a scan line (Projects list, Packages) move to the slot as separate items, not in this change.
- Copy only through the message dictionaries; no new strings.
- No release, tag, publish or deploy.

## Notes
- Research and frame skipped: one layout slot and one page, their code and tests read in the session.
- Archived 2026-12-02: the project page's read status is on its actions row, on the right.
- Follow-up items (separate threads): the Projects list and Packages scan lines move to the same `status` slot.

## Decisions (auto)
- The status keeps its right alignment when it wraps under the buttons on a phone (`margin-inline-start: auto`), so it
  reads as the same right-hand group at every width.

## Done
`PageLayout` has a `status` slot: the status shares the actions row, on the right, and keeps to the right when it
wraps on a phone. The project page shows its Read badge, read time and state date there, beside History and Open the
repository. Unit tests and the project-page e2e green. No owner step; rides the next release.
