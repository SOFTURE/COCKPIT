---
change_id: e2e-shown-locators
title: "Every e2e locator on the page reads only what is shown, never React's streamed copy"
status: plan_reviewed
roadmap_item: null
branch: claude/project-thread-6p5kqy
created: 2026-12-04
updated: 2026-12-04
---

## Intent
No e2e locator built on the page can match React's hidden streamed copy of the page (`<div hidden id="S:0">`, kept
until the stream is swapped in). One shared helper scopes a locator to what is shown, every page-level locator in the
suite goes through it, and lint refuses a page-level locator that does not.

## Context
- master CI red on 8c8d885 (plan-picks.spec.ts, strict mode violation, second match inside `[id="S:0"]`), fixed for the
  Board helpers only in PR #279 (change plan-board-e2e-streamed-copy, `:not([hidden] *)` in `e2e/plan-board.ts`).
- The same race applies to every other page-level CSS locator in the suite, and (measured, see research.md) to
  `getByText`, `getByLabel` and `getByPlaceholder`, which also match inside a `[hidden]` subtree. `getByRole` does not.
- Owner rule: e2e must be ultra stable.

## Constraints
- Owns: `e2e/**`, `eslint.config.mjs`, a local lint rule file.
- Test-only change: no app code, nothing to release.
- No retry, no timeout, no skipped test (AGENTS.md CI rules).
- Starts on PR #279's branch (rebased onto master once #279 merges).

## Notes
- `frame` skipped: the cause is in the CI log and the fix is the one #279 already proved, applied suite-wide.
