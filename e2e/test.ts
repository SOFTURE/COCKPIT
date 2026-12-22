// The `test` every spec imports (eslint keeps them on it): @softure-ai/testing's test, which removes two race classes for
// every spec at once:
// - Isolation: a worker of a project with `isolatedServer` (playwright.config.ts, e2e/worker-server.ts) runs its own app
//   server on its own database. A worker runs its tests one after another, so no other test scans, refreshes the page
//   or changes the lists a test reads while it runs.
// - Settled actions: a navigation (`goto`, `reload`, `goBack`, `goForward`) first waits until every server action the
//   context sent has answered, so a navigation never cancels an action a click started (log out, delete, Scan now).
// - Shown locators: `shown(…)` limits a page-level locator to what the page shows, never React's hidden streamed copy
//   (`<div hidden id="S:0">`); lint (`softure/shown-locators`) refuses an unwrapped one.
// On top of it, `goto` and `reload` of the test's page return only once React has taken the page over, so a click right
// after them is never lost (e2e/wait-until-interactive.ts), and every test fails when its page broke the
// Content-Security-Policy (#312): the browser reports each blocked script, style, image or connection, so every spec
// checks the policy of every screen it visits.
import { test as base } from "@softure-ai/testing/playwright";
import { watchCspViolations } from "./csp-violations.ts";
import { settleNavigations } from "./wait-until-interactive.ts";

export { expect, shown } from "@softure-ai/testing/playwright";

export const test = base.extend<{ cspGuard: undefined }>({
  page: async ({ page }, provide) => {
    settleNavigations(page);
    await provide(page);
  },
  cspGuard: [
    async ({ page }, use) => {
      const violations = await watchCspViolations(page);
      await use(undefined);
      base.expect(violations, "the page broke its Content-Security-Policy").toEqual([]);
    },
    { auto: true },
  ],
});
