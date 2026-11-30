# Implementation review: mcp-read-roadmaps

Verdict: approve.
- Drift from plan: none. One addition: `isOpenItemStatus` in `src/roadmap/promote-roadmap.ts`, so the list's
  `nextItems` and the page's promote rule share one definition of an open item (the item's "called, never copied").
- Correctness: the list touches `readInbox`, `readOverview` and `readProjectStates`, all database reads (checked
  `load-inbox.ts`, `load-overview.ts`, `findReads`); `get_roadmap` resolves the project in the overview first, then
  calls `loadRoadmapView` through `loadWatchedRepositories`, as the page does.
- Untrusted text: both answers go through `wrapAnswer`; server tests pin a hostile roadmap title and item outcome.
- Messages: copy in `messages/en.ts` and `messages/pl.ts` (own blocks plus `errors.roadmapUnknown`); the Polish catalog
  test covers the new tools.
- Tests: every test the item names exists; e2e on the built app passes; README documents both tools.

Findings: none open.
