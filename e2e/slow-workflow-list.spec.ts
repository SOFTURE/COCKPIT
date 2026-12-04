import { authMessages } from "@softure-ai/auth";
import { submitLogin } from "@softure-ai/testing/playwright";
import { expect, shown, test } from "./test.ts";
import { en } from "../messages/en.ts";
import { fillMessage } from "../messages/index.ts";
import { OWNER_EMAIL, OWNER_PASSWORD, SLOW_WORKFLOWS_DELAY_MS } from "./fixtures.ts";
import { openFromSidebar } from "./open-from-sidebar.ts";
import { submitRepository } from "./submit-repository.ts";
import { waitForHydration } from "./wait-for-hydration.ts";

// The "slow-list" project's forge answers each repository's workflow list late. The Actions page's form reads that list
// from its own route once it is on screen (2026-12-01: a server action, and then a promise streamed into the page,
// each held every link of the app until the forge answered): the page and its title field work at once, only the
// workflow field shows its loader, a sidebar link opens its screen meanwhile, and the workflows fill in once they arrive.
const PROJECT = "example-org/relay-web";
const copy = en.broadcast.workflow;

test("Actions and the sidebar respond before the slow workflow list arrives", async ({ page }) => {
  test.setTimeout(3 * SLOW_WORKFLOWS_DELAY_MS + 60_000);
  await page.goto("/");
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
  await page.goto("/settings");
  await submitRepository(page, PROJECT);
  await expect(page.getByRole("region", { name: en.repositories.heading }).getByRole("status")).toContainText(
    fillMessage(en.repositories.added, { name: PROJECT }),
  );

  const started = Date.now();
  await page.goto("/actions");
  await expect(page.getByRole("heading", { level: 1, name: en.actions.title })).toBeVisible();
  // Only the workflow field waits: its loader shows, the title field takes text.
  await expect(page.getByRole("status", { name: copy.loading })).toBeVisible();
  const title = page.getByRole("textbox", { name: en.broadcast.titleLabel });
  await waitForHydration(title);
  await title.fill("Nightly check");
  await expect(title).toHaveValue("Nightly check");
  // A sidebar link opens its screen while the forge still holds the list.
  await openFromSidebar(page, { link: en.shell.inbox, path: "/inbox", heading: en.inbox.title });
  expect(Date.now() - started).toBeLessThan(SLOW_WORKFLOWS_DELAY_MS);

  // Back on Actions, the workflows fill in once the forge answers (the read started above is shared, then cached).
  await page.goto("/actions");
  await expect(shown(page.locator("[data-broadcast-workflow-select]"))).toBeVisible({ timeout: 2 * SLOW_WORKFLOWS_DELAY_MS });
  await expect(page.getByRole("status", { name: copy.loading })).toHaveCount(0);
});
