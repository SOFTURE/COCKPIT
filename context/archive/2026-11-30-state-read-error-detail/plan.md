# Plan: state-read-error-detail

## Approach
1. `parseProjectState` keeps the first 10 zod issues as `path: message` lines (path as `a.b[3].c`, each line at most
   200 characters) on its `state.invalid` error value.
2. Migration `modules/projects/migrations/0016_add_read_failure_detail.sql`: `ALTER TABLE reads ADD COLUMN
   failure_detail jsonb` (rollback in its header). Drizzle `reads.failureDetail`.
3. `modules/projects/reads.ts`: `ReadFailureDetail` (zod schema + type), `failureDetail` on `RecordReadInput` and
   `ProjectRead`; `recordRead` always overwrites it (null clears); `findReads` narrows it (anything else → null).
4. Scan: the contract mismatches for `state_invalid`, the forge's status and failure kind for `not_readable` /
   `unavailable` / an unparsable file; null otherwise.
5. Page: `ProjectPageFailure.detail`; `ReadFailureDetails` lists the mismatches (theme list text, one per line) or
   names the forge answer (`HTTP 403 (refused)`); copy in `messages/en.ts` and `messages/pl.ts` (`projectPage`).
6. Repair issue: `describeRepairReason` adds one sub-line per mismatch (`toCode`) or the forge answer.

## Key decisions
- The detail is plain text everywhere: React escapes it on the page; the issue body puts each line through `toCode`.
- The stored-state-no-longer-parses case (`failure: null`, read ok) stays as RP-1 left it: there is no read failure.

## Phase 1: Store and show the detail
- Files: `src/state/state-schema.ts`, `src/scan/scan-projects.ts`, `modules/projects/{reads,schema}.ts`,
  `modules/projects/migrations/0016_add_read_failure_detail.sql`, `src/project-page/{build-project-page,
  project-page-sections}.ts(x)`, `src/forge/issues.ts`, `messages/{en,pl}.ts`, `tests/**`, `e2e/**`.
- Mode: TDD for the parser, the scan and the issue format; view test after the component.
- Done when: a fixture with two bad fields gives both paths in order; the cap of 10 and the length cap; a forge 403
  stores `{ kind: "forge", status: 403, code: "refused" }`; a later good read clears the detail; the migration on a
  database with old rows leaves them with null; the tab and the issue body render the detail exactly; an instruction
  in a bad key stays text (escaped in the issue, plain text on the page); e2e Error tab of a project with an invalid
  state shows its mismatches; screenshots at 1280 and 390 px, light and dark, inspected; gates green; PR CI all green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Store and show the detail

#### Automated
- [x] 1.1 Parser keeps the mismatches: two paths in order, the cap of 10, the length cap — b1f3463
- [x] 1.2 Migration 0016 and storage: old rows read null, a 403 stores its status, a good read clears it — b1f3463
- [x] 1.3 Error tab and repair issue show the detail exactly; an instruction stays text — b1f3463
- [x] 1.4 E2e: the Error tab of a project with an invalid state lists its mismatches — b1f3463
- [x] 1.5 Gates green: typecheck, lint, unit, e2e: unit 1115/1115 (155 files), e2e 137/137 locally — b1f3463

#### Manual
- [x] 1.6 Screenshots at 1280 and 390 px, light and dark, of the `state_unreadable` row with the detail inspected (evidence store): project files `cockpit/evidence/state-read-error-detail/04-state-detail-after-{1280,390}-{light,dark}.webp` — b1f3463
