---
change_id: state-read-error-detail
title: "An unreadable state names exactly what failed"
status: archived
roadmap_item: RP-3
branch: claude/project-thread-2vrbmv
created: 2026-11-30
updated: 2026-11-30
archived_at: 2026-11-30
---

## Intent
When a read fails, the read row stores the detail: for `state_invalid` the first contract mismatches (at most 10 zod issues as `path: message`, e.g. `active_roadmap.items[3].status: invalid enum value`), for `not_readable` / `unavailable` the forge's HTTP status and error code; the Error tab's `state_unreadable` row and the repair issue body show it. A later good read clears it. Migration: `reads.failure_detail jsonb NULL` (the next free number after CT-40's); rollback: drop the column. The detail comes from the project's file, so it is shown as text and passed to the issue body escaped, never as markdown or instructions.

## Context
The roadmap item (project-repair), verbatim:

### RP-3: An unreadable state names exactly what failed
- **Change ID:** `state-read-error-detail`
- **Status:** ready
- **Outcome:** when a read fails, the read row stores the detail: for `state_invalid` the first contract mismatches
  (at most 10 zod issues as `path: message`, e.g. `active_roadmap.items[3].status: invalid enum value`), for
  `not_readable` / `unavailable` the forge's HTTP status and error code; the Error tab's `state_unreadable` row and the
  repair issue body show it. A later good read clears it. Migration: `reads.failure_detail jsonb NULL` (the next free
  number after CT-40's); rollback: drop the column. The detail comes from the project's file, so it is shown as text
  and passed to the issue body escaped, never as markdown or instructions.
- **Prerequisites:** RP-2
- **Touches (estimate):** `src/state/state-schema.ts` (`parseProjectState` keeps the issues), `src/scan/scan-projects.ts`,
  `modules/projects/reads.ts`, `modules/projects/schema.ts`, `modules/projects/migrations/<next>_*`,
  `src/project-page/build-project-page.ts`, `src/project-page/error-tab.tsx`, `src/forge/issues.ts`,
  `messages/en.ts`, `messages/pl.ts`, `tests/**`.
- **Size:** M
- **Unknowns:**
  - Whether `parseProjectState`'s other callers need the detail; recommended: return it in the error value and let
    callers ignore it. (owner: research; blocks: no)
- **Tests:** `parseProjectState` on a fixture with two bad fields returns both paths in order; the cap of 10; a
  forge 403 stores `{ status: 403 }`; a later good read clears the detail; migration test on a database with old
  rows; the tab and the issue body render the detail exactly; an instruction inside a bad field's value stays text.
- **Risk:** a large or hostile state file bloating the row; the cap and a length limit per message guard it.
- **Baseline:** today "the state does not match the contract"; after: which field and why.
- **PRD refs:** FR-3, FR-8, FR-11 (owner's request 2026-11-30)
- **Input:** context/backlog/roadmap-project-repair/state-read-error-detail/change.md

Findings gathered while recording the roadmap (2026-11-30, master 00a4597):
- The owner's request (2026-11-30, with two screenshots): a project row with the red broken mark on the projects
  list, and that project's page showing a green "Read" badge, the tabs Waiting, Roadmaps, Changes, Routines,
  Production, Settings, and nothing about the problem. Words: "when a project has an error, an Error tab should
  appear as the main one, showing why the project is not read correctly, plus filing an issue straight to that
  project so it fixes it and the project becomes readable; the issue is filed with a button".
- The COCKPIT MCP `get_project` for the owner's example project (2026-11-30 07:44Z): `status: broken`,
  `brokenReasons: ["ci_failed"]`, `read.status: ok`, `ci: { kind: run, result: failed, pullRequest: {...} }`,
  `doctor: ok`. The project is readable; it is broken by its failed CI run, which the page does not show.
- `src/status/project-status.ts`: `BROKEN_REASONS = ["state_unreadable", "ci_failed", "doctor_failing", "unhealthy"]`,
  computed only by the overview (`src/overview/build-overview.ts`, `toRun`, `toDoctor`); the project page computes no
  status. `src/project-page/project-tabs.ts` defaults to `waiting` through `pickTab`.
- `ReadFailureNotice` (`src/project-page/project-page-sections.tsx`) shows only the read category; `parseProjectState`
  (`src/state/state-schema.ts`) returns `state.invalid` without zod's issues.
- Issue kinds and their idempotency: `src/forge/issues.ts`, `src/roadmap/promote-roadmap.ts` (marker check before
  create), `app/(app)/projects/[owner]/[name]/roadmaps/[slug]/actions.ts` (create, then `wakeAfterIssue`).

## Constraints
- Owns (exclusive while it runs): `src/state/state-schema.ts` (`parseProjectState` keeps the issues), `src/scan/scan-projects.ts`, `modules/projects/reads.ts`, `modules/projects/schema.ts`, `modules/projects/migrations/<next>_*`, `src/project-page/build-project-page.ts`, `src/project-page/error-tab.tsx`, `src/forge/issues.ts`, `messages/en.ts`, `messages/pl.ts`, `tests/**`.
- Prerequisites: RP-2
- Follow the roadmap's binding layout rule and test rule; evidence at 1280 and 390 px, light and dark, through
  `softure-evidence`, never in git.
- COCKPIT stays read-only toward watched repositories except the one cockpit issue (AGENTS.md).

## Notes
- Frame skipped: the item is a narrow, well-defined data path (store the read's failure detail and show it); no competing framing.

## Done
- An unreadable state names exactly what failed: the read stores the first contract mismatches or the forge's HTTP
  status and failure kind (migration `0016`), shown on the Error tab's `state_unreadable` row and in the repair issue;
  a later good read clears it; waiting: release
