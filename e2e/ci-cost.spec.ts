import type { Page } from "@playwright/test";
import { authMessages } from "@softure-ai/auth";
import { submitLogin } from "@softure-ai/testing/playwright";
import { expect, shown, test } from "./test.ts";
import { captureEvidence } from "./capture-evidence.ts";
import { expectNoSidewaysScroll } from "./expect-layout.ts";
import { OWNER_EMAIL, OWNER_PASSWORD } from "./fixtures.ts";
import { scanUntilSettled } from "./scan-until-settled.ts";
import { submitRepository } from "./submit-repository.ts";

// FR-18. Shares the database with the other specs: it watches a repository no other spec uses, the only one whose CI costs
// anything, and confirms the notice it causes.
const PROJECT = "example-org/ci-cost-app";
/** The pass runs beside the scan, so it may end after the scan's rows have settled. */
const PASS_MS = 30_000;

async function signIn(page: Page, path: string) {
  await page.goto(path);
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
}

test("the month's CI cost shows on Projects, and its notice on the inbox goes once it is confirmed", async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page, "/settings");
  await submitRepository(page, PROJECT);
  await expect(page.getByRole("status").first()).toContainText(`${PROJECT} is now watched.`);
  await scanUntilSettled(page, [PROJECT]);

  const notice = shown(page.locator("[data-ci-budget-notice]"));
  await expect(async () => {
    await page.goto("/inbox");
    await expect(notice).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: PASS_MS });
  await expect(notice).toContainText(/CI passed USD\s10\.00 of the USD\s50\.00 budget in \w+ \d{4}/);
  await expect(notice).toContainText("Nothing was stopped.");
  await captureEvidence(page, { name: "01-ci-budget-notice", target: () => notice });
  await notice.getByRole("link", { name: "See the cost" }).click();

  const section = shown(page.getByRole("region", { name: /^CI cost in / }));
  await expect(section.locator('[data-stat="spent"]')).toContainText(/USD\s15\.05/);
  await expect(section.locator('[data-stat="left"]')).toContainText(/USD\s34\.95/);
  await expect(section.locator('[data-stat="minutes"]')).toContainText("12,000");
  await expect(section).toContainText(/Thresholds passed: USD\s10\.00\./);
  await section.getByText("Projects and most expensive workflows").click();
  await expect(section.getByRole("table", { name: "CI cost by project" }).getByRole("row", { name: PROJECT })).toContainText(/USD\s15\.05/);
  await expect(section.getByRole("table", { name: "Most expensive workflows" }).getByRole("row", { name: /^ci/ })).toContainText(PROJECT);
  await captureEvidence(page, { name: "02-ci-cost-section", target: () => section });
  await page.setViewportSize({ width: 390, height: 844 });
  await expectNoSidewaysScroll(page);
  await page.setViewportSize({ width: 1280, height: 900 });

  await notice.getByRole("button", { name: "Got it" }).click();
  await expect(notice).toHaveCount(0);
  await page.goto("/inbox");
  await expect(page.getByRole("heading", { name: "Inbox", level: 1 })).toBeVisible();
  await expect(notice).toHaveCount(0);
});
