---
change_id: plan-board-in-mcp
title: "An assistant reads the board"
status: archived
roadmap_item: PL-4
branch: claude/project-thread-mkc5im
created: 2026-12-02
updated: 2026-12-02
archived_at: 2026-12-02
---

## Intent
a read tool `get_plan_board` answers the board as the page shows it: columns in order, each with its roadmap groups (project, slug, title, done/total) and items (ID, outcome, status, stage, blocked reason, issue link when sent), from the same `buildPlanBoard`; an optional `project` and project-group filter; text from watched repositories inside the untrusted-data markers, as the other tools. Listed in the tool catalogue and the server info.

## Context
> ### PL-4: An assistant reads the board
> - **Change ID:** `plan-board-in-mcp`
> - **Status:** ready
> - **Outcome:** a read tool `get_plan_board` answers the board as the page shows it: columns in order, each with its
>   roadmap groups (project, slug, title, done/total) and items (ID, outcome, status, stage, blocked reason, issue link
>   when sent), from the same `buildPlanBoard`; an optional `project` and project-group filter; text from watched
>   repositories inside the untrusted-data markers, as the other tools. Listed in the tool catalogue and the server info.
> - **Prerequisites:** PL-1
> - **Touches (estimate):** `src/mcp/plan-reads.ts` (new), `src/mcp/cockpit-server.ts`, `src/mcp/tool-catalog.ts`,
>   `messages/en.ts`, `messages/pl.ts` (tool copy), `tests/mcp/plan-reads.test.ts`, `e2e/mcp.spec.ts`.
> - **Size:** S
> - **Tests:** unit: the answer for a board with every column, an empty board, an unknown project (the existing lookup
>   error), untrusted text wrapped. e2e: the MCP spec lists the tool and reads the fixture board.
> - **Input:** context/archive/2026-12-02-plan-board-in-mcp/change.md

Findings gathered while shaping the roadmap plan-board:
- Existing reads: `src/mcp/roadmap-reads.ts` (`list_roadmaps`, `get_roadmap`), server `src/mcp/cockpit-server.ts`,
  catalogue `src/mcp/tool-catalog.ts`; untrusted-data markers as in the other tools.

## Constraints
- Owns (estimate): `src/mcp/plan-reads.ts` (new), `src/mcp/cockpit-server.ts`, `src/mcp/tool-catalog.ts`, `messages/en.ts`, `messages/pl.ts` (tool copy), `tests/mcp/plan-reads.test.ts`, `e2e/mcp.spec.ts`.
- The board spec and the test rule in `context/foundation/roadmap.md` `## Order` bind this change.
- COCKPIT writes nothing to a watched repository except cockpit issues (and the owner-picked workflow dispatch).
- Every CI job green before the merge; no release, tag, publish or deploy (the coordinator runs one batch release).

## Notes
- `softure-frame` skipped: the item is a read of an existing, owner-approved board; the outcome is fixed by the roadmap.
- Archived 2026-12-02: `get_plan_board` answers the Board column by column (optional `project` and `group` by name),
  through the Board page's own loader; no UI change, so no screenshots.

## Done
- PL-4 done_code (waiting: release): MCP read tool `get_plan_board`.
