---
change_id: read-state-schema-v3
title: "COCKPIT reads context/state.json schema version 3 and shows its owner fields"
status: archived
roadmap_item: null
branch: claude/project-thread-moteps
created: 2026-12-01
updated: 2026-12-01
archived_at: 2026-12-01
---

## Intent
A project on `@softure-ai/skills` 0.43.0 stays in the scan: COCKPIT accepts `context/state.json` with
`schema_version: 3` as well as 2, and the inbox dialog shows the owner fields that version 3 adds to an
`owner_queue` entry (`title`, `why`, `what`, `steps`, `answers`, `refs`, `origin`) when the project writes them,
falling back to what it derives from `text` today.

## Context
Issue #212. Skills 0.43.0 writes version 3 (contract: `skills/softure-doctor/references/state.schema.json` in the
package): `chat_language` at the top, the owner fields per entry, all optional; "a reader of older files treats them as
absent". COCKPIT's reader (`src/state/state-schema.ts`) takes only `z.literal(2)`, so such a project reads as
`state_invalid` and drops out of the overview and the inbox. COCKPIT itself moves to 0.43.0 with #213 (#211).
The owner fields answer SOFTURE/SKILLS#118 (the readable-inbox change derived a title and steps from `text` until then).

## Constraints
- Owns: `src/state/state-schema.ts`, `src/inbox/{entry-summary.ts,inbox-row.tsx}`, `messages/{en,pl}.ts`,
  `tests/state/**`, `tests/inbox/**`, `tests/support/state-fixture.ts`, `e2e/fake-forge.ts`, `e2e/inbox.spec.ts`.
- Version 2 keeps working unchanged; version 1 stays "too old"; any other version stays invalid.
- `text` stays the entry's identity for answers (issue marker, `answer-entry.ts` comparison): the owner fields are
  display only.
- Read-only toward watched repositories; no skills change; no release.
- Tests: unit (both versions, the new fields' types, an unknown version 4) and e2e (a version 3 project in the inbox
  dialog, next to the version 2 fixtures already covered).

## Notes
- Frame skipped: the issue names the cause (literal 2) and the contract; nothing to reframe.

## Done
- Merged with all CI jobs green; the release carries it (release.owner: true). Closes #212.
