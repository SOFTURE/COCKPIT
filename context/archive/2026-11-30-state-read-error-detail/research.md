# Research: state-read-error-detail

Master 8b332c4, 2026-11-30.

## How it works today
- `parseProjectState` (`src/state/state-schema.ts`) returns `err("state.invalid")` and drops zod's issues; its only
  production caller is the scan (`src/scan/scan-projects.ts`). `Err` from `@softure-ai/core` carries only a code, so
  the issues travel as an extra field on the error value (`Err<"state.invalid"> & { mismatches }`); callers that only
  read `error` keep working.
- zod 4.6 issues carry `path` (keys and indexes) and `message`. Its messages name the expected shape, not the
  received value (`Invalid input: expected string, received number`, `Invalid option: expected one of ...`), but a
  path can hold a key taken from the project's file, so every line is capped in length and treated as text.
- The scan maps a forge failure to a read status in `toReadStatus`: `refused` carries the HTTP status (403, 422, ...),
  `unauthorized` is a 401, `invalid_answer` is a 2xx body that is not JSON, `unavailable` has no status (5xx or the
  network). `not_found` is `no_state`, not a failure.
- `recordRead` (`modules/projects/reads.ts`) upserts `projects.reads` (status, issues status, last good state and
  issues, times). `findReads` feeds the overview, the inbox, the project page and the scan page.
- The page turns a failed read into `ProjectPageFailure` (`toFailure`, `src/project-page/build-project-page.ts`);
  `ReadFailureDetails` (`src/project-page/project-page-sections.tsx`) shows it in the Error tab's `state_unreadable`
  row (RP-1); `formatRepairIssue` (`src/forge/issues.ts`) prints it in the repair issue (RP-2), with `toCode` already
  turning outside text into a safe inline code span.
- Migrations: the last on master is `0014_add_broadcast_origin.sql` (CT-40). `fire-shows-its-session` (PR #192)
  took `0015` while this change ran, so this change takes `0016` (renumbered after merging master).

## Decisions
- Detail shape (stored as `reads.failure_detail jsonb NULL`, narrowed with zod on the way out):
  `{ kind: "contract", mismatches: string[] }` for `state_invalid` from the contract, and
  `{ kind: "forge", status: number | null, code: "refused" | "unauthorized" | "invalid_answer" | "unavailable" }` for a
  forge failure. Every read writes the column, so a good read (or `no_state`, `state_too_old`) clears it.
- Caps: 10 mismatches, 200 characters each (path and message), so a hostile file cannot bloat the row.
- Other callers of `parseProjectState`: none need the detail (only tests); the overview keeps its own status.
