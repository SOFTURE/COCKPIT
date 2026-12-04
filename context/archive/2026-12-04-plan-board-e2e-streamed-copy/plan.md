# Plan: plan-board-e2e-streamed-copy

## Approach
`e2e/plan-board.ts` scopes every Board locator to elements outside a `[hidden]` subtree (`:not([hidden] *)`): the
columns (`boardColumnByKey`) and a new `boardRoot(page)` that `plan-picks.spec.ts` uses instead of its own
`[data-slot="board"]`. A streamed copy then never matches, and every read waits for the board on screen.

## Decisions (auto)
- Exclude `[hidden]` subtrees, not invisible elements: columns hidden with CSS below 1280 px are real columns the specs
  still address.

## Phase 1: Locators
- Files: `e2e/plan-board.ts`, `e2e/plan-picks.spec.ts`.
- Mode: test-after.
- Done when: the plan specs green 3 runs in a row at 4 workers; lint green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Locators

#### Automated
- [x] 1.1 Plan specs green 3 runs in a row (plan-picks, plan, plan-send: 8/8 each, 4 workers), lint green — eb34c87
