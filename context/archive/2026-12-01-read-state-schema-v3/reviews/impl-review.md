# Implementation review: read-state-schema-v3

Verdict: approve.

- Plan drift: none. Both phases as planned; MCP answers and the digest keep `text` (Decisions (auto)).
- Correctness: version 2 parses unchanged (unit tests, existing e2e fixtures); version 3 keeps every owner field
  (zod would otherwise strip them); version 4 and a wrongly typed owner field are invalid with their path. `text` still
  carries the answer identity, so sent answers keep matching.
- Display: own title cut to the row limit; empty owner fields fall back to the derived values; project refs replace the
  derived reference; per-entry answer meanings map `done` and `yes` by kind.
- Untrusted text: the new fields render through `InlineMarkdown`, as `text` already does.
- Tests: `tests/state/state-schema.test.ts` (+4), `tests/inbox/entry-summary.test.ts` (+4), e2e
  `inbox.spec.ts` "a project on state schema 3 stays in the inbox …" on fixture `example-org/schema-three-app`.
- Evidence: `npm run typecheck`, `npm run lint` clean; `npm test` 174 files / 1293 tests passed; e2e
  `inbox.spec.ts overview.spec.ts project-page.spec.ts` 19 passed on a fresh build.
