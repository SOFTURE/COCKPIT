---
change_id: one-inbox-count
title: "Every inbox counter counts the same entries: those still waiting for an answer"
status: archived
roadmap_item: null
branch: claude/project-thread-ph2qvu
created: 2026-12-01
updated: 2026-12-01
archived_at: 2026-12-01
---

## Intent
The sidebar's Inbox badge, the inbox tabs, the "Waiting for you" heading, the project page's Waiting tab and section,
the overview, the digest and the MCP answer all count the same thing, from one shared definition: entries nobody has
answered yet. An entry already answered (its cockpit issue sent or done) while the project still lists it is shown
apart as "Answered, waiting for the project", with its own count, so the owner sees why it is still there.

## Context
The owner, 2026-12-01, on production v2026.12.01-2: the sidebar badge shows 17 while the inbox shows All 21 and
"Waiting for you 21". The sidebar counts `answer.kind === "open"`; the inbox page and the project page count every row
that is not put off, which includes rows answered through a cockpit issue (sending, sent, done) that the project has
not settled yet (here CT-10 #217, CMP-20 #219, CMP-21 #220 in COCKPIT and one more).

## Constraints
- Owns: `src/inbox/{build-inbox.ts,inbox-tabs.ts}`, `app/(app)/inbox/page.tsx`, `app/(app)/projects/[owner]/[name]/page.tsx`,
  `src/project-page/project-page-sections.tsx`, `src/overview/build-overview.ts`, `src/digest/build-snapshot.ts`,
  `messages/{en,pl}.ts`, `tests/inbox/**`, the e2e specs that look up an answered row.
- One shared definition in `build-inbox.ts` (`getInboxSection`, `isWaitingRow`, `countWaitingRows`); no counter
  filters rows by itself.
- Layout: the inbox and the project page show three groups in this order: Waiting for you (open), Answered, waiting
  for the project (sending, sent, done), Put off (deferred); each with its count; the answered group reuses the shared
  row and the existing SectionCard / sub-heading patterns.
- Tests: unit for the classification and every counter source (tabs, build-inbox counts, overview counts); e2e that
  after an answer the sidebar badge, the All tab, the project tab and the "Waiting for you" heading show the same
  number, and the answered row sits in the answered group with its count.

## Notes
- `frame` skipped: the cause is measured (two definitions of "waiting"), the fix is to unify them.

## Done
- Merged with all CI jobs green; the release carries it (release.owner: true).
