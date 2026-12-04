// The `test` every spec imports (eslint keeps them on it): @softure-ai/testing's test, which removes two race classes for
// every spec at once:
// - Isolation: a worker of a project with `isolatedServer` (playwright.config.ts, e2e/worker-server.ts) runs its own app
//   server on its own database. A worker runs its tests one after another, so no other test scans, refreshes the page
//   or changes the lists a test reads while it runs.
// - Settled actions: a navigation (`goto`, `reload`, `goBack`, `goForward`) first waits until every server action the
//   context sent has answered, so a navigation never cancels an action a click started (log out, delete, Scan now).
import type { Locator } from "@playwright/test";

export { expect, test } from "@softure-ai/testing/playwright";

/** Matches anything outside a `[hidden]` subtree. CSS-hidden elements still match: specs address them on purpose. */
const OUTSIDE_HIDDEN_SUBTREE = ":not([hidden] *)";

/**
 * The locator, limited to what the page shows: never inside a `[hidden]` subtree, such as the copy React keeps in
 * `<div hidden id="S:0">` while it swaps a streamed segment in (master CI on 8c8d885 matched a column twice). Every
 * locator a spec builds on the page with CSS, text, label, placeholder, test id, alt text or title goes through it
 * (lint: `cockpit/shown-page-locator`); `getByRole` already skips hidden content.
 */
export function shown(locator: Locator): Locator {
  return locator.and(locator.page().locator(OUTSIDE_HIDDEN_SUBTREE));
}
