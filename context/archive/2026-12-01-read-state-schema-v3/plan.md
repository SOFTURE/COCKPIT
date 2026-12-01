# Plan: read-state-schema-v3

## Approach
Widen the schema to versions 2 and 3 with the v3 fields optional, then let the inbox summary prefer the owner fields
over what it derives from `text`, and show `why`, `refs` and per-entry answer meanings in the dialog.

## Decisions (auto)
- `schema_version: z.union([z.literal(2), z.literal(3)])`; fields optional regardless of version (contract says older
  readers treat them as absent; a v2 file with them is harmless).
- Empty `title`/`what`/`steps` count as absent.
- MCP answers and the e-mail digest keep `text` (follow-up, not this change).

## Phase 1: schema (TDD)
- `src/state/state-schema.ts`: version union, `chat_language` optional nullable, entry fields optional.
- `tests/state/state-schema.test.ts`: v3 with every field parses and keeps them; v2 still parses; v4 invalid; a wrong
  type in a v3 field (`steps: "x"`) invalid with its path.
- Done when: unit tests and typecheck pass.

## Phase 2: inbox shows the owner fields (TDD)
- `src/inbox/entry-summary.ts`: `getEntrySummary(text, item, fields?)` takes the owner fields; title/body/steps/origin
  from them when present; adds `why` and `refs`.
- `src/inbox/inbox-row.tsx`: passes the entry's fields; "Why it matters" section when `why`; refs as "More in" lines;
  answer meanings from `entry.answers` when present (done ↔ yes by kind).
- `messages/{en,pl}.ts`: `dialogWhy`.
- Tests: summary with owner fields and fallback; row markup shows why, refs, own meanings.
- e2e: `e2e/fake-forge.ts` gets a v3 project (`example-org/sigma3-app`-style unique name); `e2e/inbox.spec.ts` watches it,
  checks the row title from `title`, the dialog's steps, why, refs, and own answer meaning.
- Done when: gates and e2e pass.

## Progress
- [x] Phase 1: schema accepts version 3 (unit tests: tests/state/state-schema.test.ts 16 passed)
- [x] Phase 2: inbox shows the owner fields (npm test 1293 passed; e2e inbox/overview/project-page 19 passed)
