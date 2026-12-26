import type { Page } from "@playwright/test";
import { authMessages } from "@softure-ai/auth";
import { submitLogin } from "@softure-ai/testing/playwright";
import { expect, test } from "./test.ts";
import { OWNER_EMAIL, OWNER_PASSWORD } from "./fixtures.ts";
import { submitRepository } from "./submit-repository.ts";
import { scanUntilSettled } from "./scan-until-settled.ts";
import { expectListEntryRows } from "./expect-list-entry-rows.ts";
import { closeEntry, openEntry } from "./open-entry.ts";
import { expectLayout, expectNoSidewaysScroll } from "./expect-layout.ts";

// Shares the database with the other specs: it watches a repository no other spec uses and looks only at its rows.
test.describe.configure({ mode: "serial" });

async function signIn(page: Page, path: string) {
  await page.goto(path);
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
}

test("after a scan the inbox lists the project's entries oldest first with their chips", async ({ page }) => {
  await signIn(page, "/settings");
  await submitRepository(page, "example-org/eta-app");
  await expect(page.getByRole("status").first()).toContainText("example-org/eta-app is now watched.");
  await scanUntilSettled(page, ["example-org/eta-app"]);

  await page.goto("/inbox");
  const rows = page.getByRole("list", { name: "Entries waiting for you, oldest first" }).getByRole("listitem").filter({ hasText: "example-org/eta-app" });
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText("Approve the eta-app release plan");
  await expect(rows.nth(0)).toContainText("Decision");
  await expect(rows.nth(0)).toContainText("ET-4");
  await expect(rows.nth(0)).toContainText(/\d+ days/);
  await expect(rows.nth(1)).toContainText("Secret");
  await expect(rows.nth(1)).not.toContainText("never asks for or stores a secret");
  // The row is compact; the secret hint sits in the details dialog with the whole entry.
  await expect(rows.nth(1)).toContainText("Set the eta-app mail provider key");
  const secret = await openEntry(rows.nth(1));
  await expect(secret).toContainText("never asks for or stores a secret");
  // The details dialog: the title without the "Owner step" label, the actions as numbered steps, the cited doc apart,
  // the project's own line behind a disclosure, and the answers in the footer.
  await expect(secret.getByRole("heading", { name: "Set the eta-app mail provider key" })).toBeVisible();
  await expect(secret.locator("[data-entry-steps] > li")).toHaveText([
    /Create a send-only key in the mail provider/,
    /Store it as MAIL_KEY in the production environment/,
    /Run npm run mail:check/,
    /Delete the old key afterwards/,
  ]);
  await expect(secret.locator("[data-entry-reference]")).toHaveText("More in docs/mail.md, Owner steps 4");
  await expect(secret.locator("[data-entry-original] p").first()).toBeHidden();
  await expect(secret.locator("[data-details-footer]").getByRole("group", { name: "Your answer" })).toBeVisible();
  await expect(secret.locator("[data-entry-answers] dt")).toHaveText(["Done", "No", "Later"]);
  await closeEntry(secret);
  await expectListEntryRows(page, page.getByRole("list", { name: "Entries waiting for you, oldest first" }), "12-inbox");

  const inboxItem = page.getByRole("list", { name: "Main" }).getByRole("listitem").filter({ hasText: "Inbox" });
  await expect(inboxItem).toContainText(/\d+/);
});

test("a project on state schema 3 stays in the inbox and its entry shows the project's own title, steps, why and answers", async ({ page }) => {
  await signIn(page, "/settings");
  await submitRepository(page, "example-org/schema-three-app");
  await expect(page.getByRole("status").first()).toContainText("example-org/schema-three-app is now watched.");
  await scanUntilSettled(page, ["example-org/schema-three-app"]);

  await page.goto("/inbox?project=example-org/schema-three-app");
  const rows = page.getByRole("list", { name: "Entries waiting for you, oldest first" }).getByRole("listitem");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("ST-2");
  await expect(rows.first()).toContainText("Set up the schema-three-app mail sender");
  const dialog = await openEntry(rows.first());
  await expect(dialog.getByRole("heading", { name: "Set up the schema-three-app mail sender" })).toBeVisible();
  await expect(dialog.locator("[data-entry-steps] > li")).toHaveText([/Add the domain mail.example.com in the mail provider/, /Copy its DNS records to the zone/]);
  await expect(dialog.locator("[data-entry-why]")).toContainText("Why it matters");
  await expect(dialog.locator("[data-entry-why]")).toContainText("The sign-up mail waits for a sender domain.");
  await expect(dialog.locator("[data-entry-refs] li")).toHaveText(["More in Deployment runbook (docs/deployment.md)"]);
  await expect(dialog).toContainText("schema-three-v1");
  await expect(dialog.locator("[data-entry-answers] dd").first()).toHaveText("The project checks the domain and sends a test mail.");
  // The project's own line stays behind the disclosure, without its markers for agents.
  await dialog.locator("[data-entry-original] summary").click();
  await expect(dialog.locator("[data-entry-original] p").first()).toContainText("configure the outbound mail of schema-three-app");
  await expect(dialog).not.toContainText("<!--");
  await closeEntry(dialog);
});

test("a project on state schema 4 stays in the inbox with its owner entries, and entries that wait for roadmap items stay out", async ({ page }) => {
  await signIn(page, "/settings");
  await submitRepository(page, "example-org/schema-four-app");
  await expect(page.getByRole("status").first()).toContainText("example-org/schema-four-app is now watched.");
  await scanUntilSettled(page, ["example-org/schema-four-app"]);

  await page.goto("/inbox?project=example-org/schema-four-app");
  const rows = page.getByRole("list", { name: "Entries waiting for you, oldest first" }).getByRole("listitem");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("SF-1");
  await expect(rows.first()).toContainText("Approve the schema-four-app billing plan");
  await expect(rows.filter({ hasText: "Store the schema-four-app payment key" })).toHaveCount(0);
});

test("a project on state schema 5 stays in the inbox, and its steps for after a release stay out", async ({ page }) => {
  await signIn(page, "/settings");
  await submitRepository(page, "example-org/schema-five-app");
  await expect(page.getByRole("status").first()).toContainText("example-org/schema-five-app is now watched.");
  await scanUntilSettled(page, ["example-org/schema-five-app"]);

  await page.goto("/inbox?project=example-org/schema-five-app");
  const rows = page.getByRole("list", { name: "Entries waiting for you, oldest first" }).getByRole("listitem");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Approve the schema-five-app storage plan");
  await expect(rows.filter({ hasText: "refresh the schema-five-app connector" })).toHaveCount(0);
});

test("a project tab shows only that project's entries without repeating its name", async ({ page }) => {
  await signIn(page, "/inbox");
  const tabs = page.getByRole("navigation", { name: "Projects with entries" });
  await expect(tabs.getByRole("link", { name: /^All/ })).toHaveAttribute("aria-current", "page");
  const projectTab = tabs.locator('[data-tab="example-org/eta-app"]');
  await expect(projectTab).toBeVisible();
  await expect(projectTab).not.toContainText("example-org");
  await projectTab.click();

  await expect(page).toHaveURL(/\/inbox\?project=example-org\/eta-app$/);
  await expect(projectTab).toHaveAttribute("aria-current", "page");
  const waiting = page.getByRole("region", { name: "Waiting for you" });
  await expect(waiting.getByRole("link", { name: "example-org/eta-app" })).toHaveAttribute("href", "/projects/example-org/eta-app");
  const rows = page.getByRole("list", { name: "Entries waiting for you, oldest first" }).getByRole("listitem");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText("Approve the eta-app release plan");
  await expect(rows.nth(0).getByRole("link", { name: "example-org/eta-app" })).toHaveCount(0);
});

test.describe("on a 390 px phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the details dialog keeps its header and its answers in view while its body scrolls", async ({ page }) => {
    await signIn(page, "/inbox?project=example-org/eta-app");
    const rows = page.getByRole("list", { name: "Entries waiting for you, oldest first" }).getByRole("listitem");
    const dialog = await openEntry(rows.filter({ hasText: "Set the eta-app mail provider key" }));
    await dialog.locator("[data-entry-original] summary").click();
    // The body is taller than the screen: scroll to its end, then to its start.
    const isScrollable = await dialog.evaluate((element) => element.scrollHeight > element.clientHeight);
    expect(isScrollable).toBe(true);
    for (const top of [Number.MAX_SAFE_INTEGER, 0]) {
      await dialog.evaluate((element, scrollTop) => element.scrollTo({ top: scrollTop }), top);
      await expect(dialog.locator("[data-details-header]").getByRole("heading", { name: "Set the eta-app mail provider key" })).toBeInViewport();
      await expect(dialog.getByRole("button", { name: "Close" })).toBeInViewport();
      await expect(dialog.locator("[data-details-footer]").getByRole("button", { name: "Done" })).toBeInViewport();
    }
    await expectLayout([dialog.getByRole("button", { name: "Close" })], ([closeBox]) => {
      expect(closeBox.width).toBeGreaterThanOrEqual(44);
    });
    await closeEntry(dialog);
  });

  test("the inbox rows fit without horizontal scroll", async ({ page }) => {
    await signIn(page, "/inbox");
    await expect(page.getByRole("heading", { name: "Inbox", level: 1 })).toBeVisible();
    await expectNoSidewaysScroll(page);
  });
});
