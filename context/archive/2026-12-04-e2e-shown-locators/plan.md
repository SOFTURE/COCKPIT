# Plan: e2e-shown-locators

## Approach
`e2e/test.ts` exports `shown(locator)`: the locator intersected (`and`) with `:not([hidden] *)`, so it never matches
inside a `[hidden]` subtree and keeps CSS-hidden elements. Every locator the suite builds on a `Page` with `locator`,
`getByText`, `getByLabel`, `getByPlaceholder`, `getByTestId`, `getByAltText` or `getByTitle` is wrapped in `shown(…)`
(including the Board helpers from #279, which move to it). A typed local lint rule refuses those calls on a `Page` or
`Frame` receiver unless they are the direct argument of `shown`. `getByRole` stays as it is (it skips hidden content).

## Decisions (auto)
- `and(":not([hidden] *)")` instead of a selector suffix: it works for text, label and placeholder locators too, and
  for selectors with commas.
- Exclude `[hidden]` subtrees, not invisible elements (same as #279): specs address CSS-hidden elements on purpose.
- A typed rule (receiver type `Page`/`Frame`) instead of a name match on `page`: helpers name their page `current`,
  `target` and so on.
- Local helper now, gap filed in SOFTURE/AI for `@softure-ai/testing` to own it; the local copy goes once it ships.

## Phase 1: Helper, rule, migration
- Files: `e2e/test.ts`, `eslint/` rule file, `eslint.config.mjs`, every `e2e/*.ts` with a page-level locator.
- Mode: test-after (the rule's worklist is the migration list; the suite is the test).
- Done when: lint green with the rule on (and red on an unscoped `page.locator` probe); typecheck green; full e2e suite
  green 3 fresh runs in a row at 4 workers.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Helper, rule, migration

#### Automated
- [x] 1.1 `shown` helper in e2e/test.ts and the typed lint rule; a probe `page.locator` is refused (probe file: `current.locator` and `current.getByText` refused, `shown(…)`, `getByRole` and `has:` accepted) — cb8105b
- [x] 1.2 Every page-level locator migrated (206 calls, 45 files); lint, typecheck and language check green — cb8105b
- [x] 1.3 Full e2e suite green 3 fresh runs in a row (4 workers): 212 passed, 1 skipped each (4.3, 4.1, 4.0 min) — cb8105b
