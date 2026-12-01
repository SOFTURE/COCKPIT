# Research: one-inbox-count

## Today
- `buildInbox` (`src/inbox/build-inbox.ts`) gives each row an `AnswerState`: `open`, `deferred`, `sending`, `sent`,
  `done`. `unansweredCount` = rows with `open`.
- Sidebar badge: `app/(app)/layout.tsx` → `inbox.unansweredCount` (open only).
- Inbox page (`app/(app)/inbox/page.tsx`): tabs (`buildInboxTabs`) and the "Waiting for you" heading count
  `!isDeferredRow` (open + sending + sent + done). Put-off rows are a separate card.
- Project page: tab count (`page.tsx`) and `EntriesSection` count `!isDeferredRow` too.
- Overview status and project rows: `countUnansweredByProject` (open only). Digest snapshot: `open` only.
  MCP `toInboxAnswer`: `unansweredCount` (open only).
- So the sidebar, overview, digest and MCP say 17; the inbox page and project page say 21. The 4 rows are answered
  entries the projects have not settled yet (open PRs #221–#223 settle three of them in COCKPIT).
- E2e specs that look up a row after answering it in the "Entries waiting for you" list: `answer`, `team`,
  `routine-steps`, `cli`, `mcp`, `row-facts`.

## Decision
- One classification `getInboxSection(row)` → `waiting | answered | deferred`; every counter and list uses it.
