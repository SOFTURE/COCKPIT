# Plan: inbox-answered-tab

## Approach
1. `src/inbox/inbox-view.ts`: `INBOX_VIEWS = ["inbox", "answered"]`, `ANSWERED_KEEP_DAYS = 7`,
   `getRecentHistory(history, now)` (answers given within the last 7 days, order kept).
2. Inbox page: a `PageTabs` "Inbox sections" with Inbox (count = waiting, as the sidebar) and Answered earlier (count =
   recent answers), `?view=answered`; `TabPanel` holds the Inbox content (project tabs and the three cards) or the
   Answered earlier card (all projects) with an empty state when nothing is recent.
3. Messages `en`/`pl`: view tab labels, the tab bar label, the empty state, the hint names the 7 days.
4. Tests: unit for `getRecentHistory` and the view pick; e2e `inbox-tabs.spec.ts`; `row-facts.spec.ts` reads the
   settled answer on the Answered earlier tab. Evidence screenshots of both tabs.

## Key decisions
- See change.md `## Decisions (auto)`.

## Phase 1: Two tabs and the 7-day window
- Files: as change.md's Owns.
- Mode: TDD for `inbox-view.ts`; e2e after.
- Done when: unit and e2e pass; gates green; PR CI all green; evidence stored.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Two tabs and the 7-day window

#### Automated
- [x] 1.1 `getRecentHistory` and the view pick with unit tests — 3b3f982
- [x] 1.2 Inbox page in two tabs; messages en/pl — 3b3f982
- [x] 1.3 E2e: both tabs, counts, address, answered list only in its tab; row-facts reads the Answered earlier tab — 3b3f982
- [x] 1.4 Gates green: typecheck, lint, unit, e2e; screenshots 1280/390 light/dark stored — 3b3f982 (verified by agent: vitest 1371 passed; playwright 150 passed; evidence in project files `cockpit/evidence/inbox-answered-tab/` 01-inbox-*, 02-answered-earlier-* at 1280/390 light/dark)
