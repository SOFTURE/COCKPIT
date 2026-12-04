---
change_id: e2e-shown-locators
title: "Every e2e locator on the page reads only what is shown, never React's streamed copy"
status: archived
roadmap_item: null
branch: claude/project-thread-6p5kqy
created: 2026-12-04
updated: 2026-12-04
archived_at: 2026-12-04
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
- Built on PR #279 (merged as a24c816).

## Notes
- `frame` skipped: the cause is in the CI log and the fix is the one #279 already proved, applied suite-wide.
- Gap filed for `@softure-ai/testing` to own the helper and the rule: SOFTURE/AI#1661.

## Summary
Every page-level e2e locator (CSS, text, label, placeholder) reads only what the page shows through `shown()` from
`e2e/test.ts`, never React's hidden streamed copy; lint (`cockpit/shown-page-locator`) refuses an unscoped one. Full
suite green 3 fresh runs in a row. Test-only change, nothing to release.
