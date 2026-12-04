---
change_id: plan-board-e2e-streamed-copy
title: "Board e2e reads only the shown board, never React's streamed copy"
status: archived
roadmap_item: null
branch: claude/project-thread-ail7w6
created: 2026-12-04
updated: 2026-12-04
archived_at: 2026-12-04
---

## Intent
The Board's e2e locators match only the board on screen, so a streamed copy of the page that React holds in a hidden
segment while it swaps the stream in never makes a locator match two columns.

## Context
- master CI red on 8c8d885 (the BD-2 merge), run https://github.com/SOFTURE/COCKPIT/actions/runs/47325662766, job e2e:
  `plan-picks.spec.ts:199` "below 1280 px the menu moves cards from the column tabs", `expectNext` →
  `columnCount(column(page, "Next"))` "strict mode violation: resolved to 2 elements", the second one inside
  `[id="S:0"]`: React's hidden streamed segment (`<div hidden id="S:0">`), present until the streamed content is swapped in.
- The same spec passed on 9cbe5da and on PR #277; BD-2 does not touch the Board. The race is the test's: it reads the
  column while the page streams.

## Constraints
- Owns: `e2e/plan-board.ts`, `e2e/plan-picks.spec.ts`.
- No retry, no timeout, no skipped test (AGENTS.md CI rules).

## Notes
- `research` and `frame` skipped: the CI log names the cause (the hidden `S:0` segment) and the fix is one selector.

## Summary
The Board's e2e locators read only the board on screen: React's hidden streamed segment no longer makes a column match
twice (master CI on 8c8d885, plan-picks.spec.ts:199). Test-only change, nothing to release.
