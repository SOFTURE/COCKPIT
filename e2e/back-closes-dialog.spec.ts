import { randomUUID } from "node:crypto";
import { authMessages } from "@softure-ai/auth";
import type { Locator, Page } from "@playwright/test";
import { submitLogin } from "@softure-ai/testing/playwright";
import { expect, test } from "./test.ts";
import { OWNER_EMAIL, OWNER_PASSWORD } from "./fixtures.ts";
import { holdScanRefresh } from "./hold-scan-refresh.ts";
import { submitGroup } from "./submit-group.ts";
import { waitForHydration } from "./wait-for-hydration.ts";

// The browser's Back (a phone's back gesture) closes the open dialog and leaves the page where it is (theme-notion
// 0.65.0). A dialog closed any other way leaves no extra step behind: one Back then leaves the page. Every run adds a
// group under a name of its own.
test.beforeEach(async ({ page }) => {
  await holdScanRefresh(page);
});

async function openSettingsFromPlan(page: Page) {
  await page.goto("/plan");
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
  await expect(page).toHaveURL(/\/plan$/);
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Settings", level: 1 })).toBeVisible();
}

async function openRename(page: Page, group: string): Promise<Locator> {
  const button = page.getByRole("button", { name: `More actions for ${group}` });
  await waitForHydration(button);
  await button.click();
  await page.getByRole("menu").getByRole("menuitem", { name: "Rename" }).click();
  const dialog = page.getByRole("dialog", { name: `Rename the group ${group}` });
  await expect(dialog).toBeVisible();
  return dialog;
}

test("Back closes the open dialog first and leaves the page on the second press", async ({ page }) => {
  await openSettingsFromPlan(page);
  const group = `Quince ${randomUUID().slice(0, 8)}`;
  await submitGroup(page, group);
  const dialog = await openRename(page, group);

  await page.goBack();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(/\/settings$/);

  await page.goBack();
  await expect(page).toHaveURL(/\/plan$/);
});

test("a dialog closed by saving leaves no extra step: one Back leaves the page", async ({ page }) => {
  await openSettingsFromPlan(page);
  const group = `Rowan ${randomUUID().slice(0, 8)}`;
  const renamed = `${group} quay`;
  await submitGroup(page, group);
  const dialog = await openRename(page, group);
  await dialog.getByRole("textbox", { name: "Name", exact: true }).fill(renamed);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button", { name: `More actions for ${renamed}` })).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/plan$/);
});
