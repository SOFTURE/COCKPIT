---
change_id: inbox-answered-tab
title: "The inbox splits into two tabs, Inbox and Answered earlier, and an answer leaves Answered earlier a week after it was given"
status: archived
roadmap_item: null
branch: claude/project-thread-bvnywa
created: 2026-12-02
updated: 2026-12-02
archived_at: 2026-12-02
---

## Intent
The inbox page opens on an "Inbox" tab (left) with everything that still lives in the projects' queues: Waiting for
you, Answered, waiting for the project, Put off, and the project tabs. A second tab, "Answered earlier", holds the
answers whose entry has left its project's queue. Such an answer is shown for 7 days after it was given and then drops
out, because the project has settled it and it no longer matters to the owner.

## Context
The owner, 2026-12-02, with a screenshot of the long "Answered earlier" card under the inbox: put it in its own tab,
keep the inbox on the left, and let the answers disappear after about a week.

## Constraints
- Owns: `app/(app)/inbox/page.tsx`, `src/inbox/{build-inbox.ts,inbox-view.ts}` (new), `messages/{en,pl}.ts`,
  `tests/inbox/**`, `e2e/inbox-tabs.spec.ts` (new), `e2e/row-facts.spec.ts`.
- Reuse the shared `PageTabs` / `TabPanel` / `pickTab` / `tabHref` (CT-21); no new tab component.
- Counters stay as #225 made them: the Inbox tab counts only waiting entries (`countWaitingRows`), the same number as
  the sidebar badge and the "Waiting for you" heading. The Answered earlier tab counts the answers it shows.
- The window applies to the inbox page's tab only; MCP and CLI keep the full history.
- Tests: unit for the 7-day window (inside, on the boundary, outside, empty) and the view pick; e2e for the two tabs,
  their counts, the address (`?view=answered`) and the answered list living only in its tab, at 1280 and 390 px.
- Evidence: screenshots of both tabs at 1280/390 in light and dark (WORKFLOW §11, project files).

## Notes
- `frame` skipped: the owner named the layout and the rule; nothing to reframe.

## Decisions (auto)
- "Answered, waiting for the project" stays on the Inbox tab: those entries are still in the project's queue, can show
  a routine retry, and answering in place must keep its dialog open (the row remounts in the same page).
- An answer expires 7 days after `answeredAt` (strictly older than 7 × 24 h is hidden).
- The Answered earlier tab lists every project (the project tabs filter only the Inbox tab).

## Done
- Merged with all CI jobs green; the next release carries it (release.owner: true).
