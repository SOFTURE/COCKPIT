# Implementation review: state-read-error-detail

Verdict: approve (auto).

## Checked
- Drift from plan: none. `parseProjectState` (`src/state/state-schema.ts`) returns `state.invalid` with its first ten
  mismatches (`toMismatches`: `path: message`, one line, at most 200 characters); the scan stores them, or the forge's
  status and failure kind (`toForgeDetail`), in `reads.failure_detail` (migration `0015`); `recordRead` always
  overwrites it, so a good, missing or too-old read clears it; `findReads` narrows it with zod (anything else → null).
- Page and issue: `ProjectPageFailure.detail` feeds `ReadFailureDetails` (one shared component, so the Error tab's
  `state_unreadable` row shows it) and `formatRepairIssue` (each mismatch through `toCode`, the forge answer as
  `HTTP <status> (<code>)`). Copy in `messages/en.ts` and `messages/pl.ts` (`projectPage.failure*`); theme tokens only.
- Migration: forward only, rollback in its header, tested from the 0014 shape with an old row (detail null).
- Evidence: e2e (`e2e/project-error-tab.spec.ts`, fixture `example-org/error-tab-invalid-app`) at 1280 and 390 px;
  screenshots light and dark inspected.

## Findings
1. Suggestion (fixed), the mismatch list used `break-all`, which cut words mid-way on a phone; now `break-words`.
2. Suggestion (noted), zod 4 messages name the expected shape, not the received value, and a path holds only schema
   keys and indexes, so a hostile value in the file does not reach the detail today. The length cap and the escaping
   still guard it; `toMismatches` is tested with a hostile message directly.
3. Suggestion (kept out of scope), a read that succeeded but whose stored state no longer parses (`failure: null`) still
   says only that it does not match; there is no failed read to store a detail on. The MCP `get_project` does not
   return the detail (the roadmap's deferred ideas).
