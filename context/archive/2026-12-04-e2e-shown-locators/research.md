# Research: e2e-shown-locators

## How it fails today
- Next streams a page: a late Suspense boundary arrives as `<div hidden id="S:0">…</div>` and React swaps it in. While
  it sits there, the DOM holds two copies of the streamed part. A locator that matches both breaks strict mode or reads
  the wrong copy (master CI on 8c8d885, plan-picks.spec.ts).
- PR #279 fixed the Board helpers with the selector suffix `:not([hidden] *)` (anything outside a `[hidden]` subtree;
  CSS-hidden elements, such as columns hidden below 1280 px, still match on purpose).

## Measurement (Playwright 1.65, Chromium, a page with one shown copy and one copy inside `<div hidden>`)
| Locator | Matches |
| --- | --- |
| `page.locator('[data-x="a"]')` | 2 |
| `page.getByText("Hello")` | 2 |
| `page.getByLabel("Name")` | 2 |
| `page.getByPlaceholder("Find")` | 2 |
| `page.getByRole("paragraph")` | 1 |
| `page.locator('[data-x="a"]').and(page.locator(":not([hidden] *)"))` | 1 |
| CSS-hidden element (`display:none`) through the same `and` | 1 (kept) |

So the brief's assumption that only raw CSS locators are exposed is too narrow: text, label and placeholder locators
are exposed too.

## Where the suite builds locators on the page
- ~162 `page.locator(…)` / `current.locator(…)` calls (37 files; most in actions-workflow-run, project-page,
  scheduled, row-facts, overview), 17 `page.getByText`, 24 `page.getByLabel`, 2 `page.getByPlaceholder`.
- Locators chained from a scoped parent (`row.locator(…)`, `getByRole(…).locator(…)`) only search inside that parent,
  so they are safe once the parent is.
- Shared test base: `e2e/test.ts` re-exports `test`/`expect` from `@softure-ai/testing/playwright`; lint
  (`cockpit/e2e-fixtures` in `eslint.config.mjs`) keeps every spec on it. Lint has type information
  (`projectService: true` from `@softure-ai/config/eslint`), so a rule can tell a `Page` receiver from a `Locator`.
- `@softure-ai/testing` helpers that take `page` as their scope (e.g. its select helper) build their own CSS locators;
  this repository cannot scope those. Any app streaming with Next hits this: a gap for `@softure-ai/testing`.
