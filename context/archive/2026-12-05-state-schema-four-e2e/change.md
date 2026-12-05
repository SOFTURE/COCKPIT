---
change_id: state-schema-four-e2e
title: "e2e: a watched project on state schema 4 stays in the inbox"
status: archived
roadmap_item: null
branch: claude/project-thread-wvizgf
created: 2026-12-05
updated: 2026-12-05
archived_at: 2026-12-05
---

## Intent
An end-to-end test proves that a watched project whose `context/state.json` is schema version 4 (written by
`@softure-ai/skills` 0.44) is read, its owner entries reach the inbox, and the entries in `owner_queue_pending` (waiting
for roadmap items still to be built) stay out.

## Context
- The release of 2026-12-05 carries the state v4 reader (PR #283, `src/state/state-schema.ts`). Only unit tests cover it
  (`tests/state/state-schema.test.ts`); the e2e fake forge had projects on schema 2 and 3 only. The live release before it
  rejects a v4 file as `state.invalid`, so this read is what the release must prove end to end (the owner's release rule:
  add the tests the batch misses before releasing).

## Constraints
- Owns: `e2e/fake-forge.ts` (one new project), `e2e/inbox.spec.ts` (one new test).
- No retry, no timeout, no skipped test (AGENTS.md CI rules).

## Notes
- `research` and `frame` skipped: the gap is one missing fixture and test next to the existing schema 3 test, and the
  reader under test is already merged.

## Summary
An e2e test proves a watched project on state schema 4 is read: its owner entry reaches the inbox and the entry pending
on roadmap items stays out. Test-only change; it rides the release of 2026-12-05 as a guard of the v4 reader.
