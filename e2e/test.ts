// The `test` every spec imports (eslint keeps them on it): @softure-ai/testing's test, which removes two race classes for
// every spec at once:
// - Isolation: a worker of a project with `isolatedServer` (playwright.config.ts, e2e/worker-server.ts) runs its own app
//   server on its own database. A worker runs its tests one after another, so no other test scans, refreshes the page
//   or changes the lists a test reads while it runs.
// - Settled actions: a navigation (`goto`, `reload`, `goBack`, `goForward`) first waits until every server action the
//   context sent has answered, so a navigation never cancels an action a click started (log out, delete, Scan now).
// - Shown locators: `shown(…)` limits a page-level locator to what the page shows, never React's hidden streamed copy
//   (`<div hidden id="S:0">`); lint (`softure/shown-locators`) refuses an unwrapped one.
export { expect, shown, test } from "@softure-ai/testing/playwright";
