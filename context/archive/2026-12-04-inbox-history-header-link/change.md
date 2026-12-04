---
change_id: inbox-history-header-link
title: "Answered earlier leaves the inbox's tab row for a quiet history link in the page header"
status: archived
roadmap_item: null
branch: claude/project-thread-2v087a
created: 2026-12-04
updated: 2026-12-04
archived_at: 2026-12-04
---

## Intent
The inbox shows two tab rows stacked: "Inbox | Answered earlier" above the project tabs (All / one per project). The
owner finds the two rows ugly and rarely needs the history. Keep only the project tabs, as before the split, and move
Answered earlier to a quiet history link on the right of the page header, opening the answered list on a page of its
own.

## Context
- Asked by the owner in the project chat on 2026-12-04 with a screenshot of the two stacked tab rows.
- The split came in with `3b3f982` (inbox in two tabs, `?view=answered`).
- The project page already has the same pattern: a "History" outline link in the header actions opening
  `/projects/<owner>/<name>/history`, whose crumbs lead back.

## Constraints
- A UI fix is a standard: the header link is one shared component (`ActionLink` in `src/shell/`), used by every
  screen that had its own copy (project page, roadmap page, Settings, inbox).
- Old addresses keep working: `/inbox?view=answered` redirects to the new page.
- The answered list itself (rows, 7-day window, empty state) is unchanged.
- Tests: unit tests for the history path and the redirect rule; the inbox e2e rewritten for the header link, the new
  page, the redirect, a 390 px phone (touch-sized link, no sideways scroll), on the shared test base.

## Notes
- frame skipped: the owner named the outcome and the layout; the existing project-history pattern settles the design.

## Decisions (auto)
- The link carries no count: the owner does not care about the history, so it stays low-key.
- The link sits on the title's row, on the right, from md up (`PageLayout actionsPlacement="title-row"`), under the
  description on a phone; the theme lacks the option (SOFTURE/AI#1652).
- The history page is `/inbox/history`: title "Answered earlier", crumbs Inbox › Answered earlier, the list in the same
  section card as before. The sidebar keeps Inbox active there (`isActivePath`).

## Done
- The inbox has one tab row (its projects); "Answered earlier" is a quiet outline link on the right of the title row
  opening `/inbox/history`; the old `?view=answered` redirects there.
- `ActionLink` is one shared shell component; `PageLayout` can place actions on the title row.
- Merged with all CI jobs green; the next release carries it (release.owner: true).
