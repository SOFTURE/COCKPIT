import { authMessages } from "@softure-ai/auth";
import type { Locator, Page } from "@playwright/test";
import { submitLogin } from "@softure-ai/testing/playwright";
import { expect, test } from "./test.ts";
import { OWNER_EMAIL, OWNER_PASSWORD } from "./fixtures.ts";
import { holdScanRefresh } from "./hold-scan-refresh.ts";
import { openSheetOnPhone } from "./open-sheet-on-phone.ts";

// On a phone the menu is a sheet over the page: a link pressed in it closes the sheet and shows the chosen page, and
// one Back returns to the page before (#399).
test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await holdScanRefresh(page);
});

function pageHeading(page: Page, name: string): Locator {
  return page.getByRole("heading", { name, level: 1, exact: true });
}

async function openInbox(page: Page): Promise<void> {
  await page.goto("/inbox");
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
  await expect(pageHeading(page, "Inbox")).toBeVisible();
}

async function openPhoneMenu(page: Page): Promise<Locator> {
  await openSheetOnPhone(page);
  const menu = page.getByRole("dialog", { name: "Navigation", exact: true });
  await expect(menu).toBeVisible();
  return menu;
}

test("a link pressed in the phone menu closes it, shows the page, and one Back returns", async ({ page }) => {
  await openInbox(page);
  const menu = await openPhoneMenu(page);
  await menu.getByRole("link", { name: "Settings", exact: true }).click();

  await expect(menu).toHaveCount(0);
  await expect(page).toHaveURL(/\/settings$/);
  await expect(pageHeading(page, "Settings")).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/inbox$/);
  await expect(pageHeading(page, "Inbox")).toBeVisible();
  await expect(menu).toHaveCount(0);
});

test("the current page pressed in the phone menu closes it, and one Back leaves the page", async ({ page }) => {
  await openInbox(page);
  await page.goto("/settings");
  await expect(pageHeading(page, "Settings")).toBeVisible();
  await page.goto("/inbox");
  await expect(pageHeading(page, "Inbox")).toBeVisible();
  const menu = await openPhoneMenu(page);
  await menu.getByRole("link", { name: "Inbox", exact: true }).click();

  await expect(menu).toHaveCount(0);
  await expect(page).toHaveURL(/\/inbox$/);
  await expect(pageHeading(page, "Inbox")).toBeVisible();

  // The closed sheet leaves no history entry of its own behind (SOFTURE/AI#2075).
  await page.goBack();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(pageHeading(page, "Settings")).toBeVisible();
});
