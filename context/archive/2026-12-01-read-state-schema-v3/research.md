# Research: read-state-schema-v3

## Today
- `src/state/state-schema.ts`: `projectStateSchema` with `schema_version: z.literal(2)`; `parseProjectState` maps 1 to
  `state.too_old`, anything else failing the schema to `state.invalid` with mismatches. zod objects strip unknown keys,
  so unknown fields are tolerated but dropped.
- Consumers of the parsed state: `src/scan/scan-projects.ts:186` (stores the parsed value), 
  `src/project-page/build-project-page.ts:108` (re-parses the stored state with `projectStateSchema`),
  `src/state/stored-entries.ts` (entries one by one with `ownerQueueEntrySchema`), and through `OwnerQueueEntry`:
  inbox, digest, decisions, forge issues, drift, roadmap summary, MCP answers.
- Inbox display: `src/inbox/entry-summary.ts` derives `title`, `body`, `origin`, `steps`, `reference` from `text`;
  `src/inbox/inbox-row.tsx` renders the row and the dialog ("What to do", "Where it comes from", "What your answer
  does" with fixed meanings from `messages`).
- Fixtures: `tests/support/state-fixture.ts` (v2), `e2e/fake-forge.ts` repositories with `createStateFixture`.
  `tests/state/state-schema.test.ts` asserts version 3 is invalid (must flip).

## Contract v3 (skills 0.43.0)
- Top level: `schema_version` 1|2|3; new optional `chat_language: string|null`.
- `owner_queue[]`: `title` (string, ≤ 80 chars, chat language), `why` (markdown), `what` (markdown), `steps`
  (string[]), `answers` ({yes?, done?, no?, later?}), `refs` ([{label, path?}]), `origin` (string). All optional.
- `id` stays required by COCKPIT (v2 behaviour); the JSON schema lists it optional only for v1.

## Risks
- Stored states from older scans: `getStoredEntries` and the project page re-parse them; optional fields keep them valid.
- The project page parses with the full schema: it must accept 3 too (same schema object, fine).
- Untrusted text: the new fields render through `InlineMarkdown` like `text` already does; MCP answers keep `text` only
  (adding fields there needs the untrusted-text wrapping; left for a follow-up).
