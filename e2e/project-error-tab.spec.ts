import type { Page } from "@playwright/test";
import { authMessages } from "@softure-ai/auth";
import { expect, submitLogin, test } from "@softure-ai/testing/playwright";
import { captureEvidence } from "./capture-evidence.ts";
import { OWNER_EMAIL, OWNER_PASSWORD } from "./fixtures.ts";
import { holdScanRefresh } from "./hold-scan-refresh.ts";
import { scanUntilSettled } from "./scan-until-settled.ts";
import { submitRepository } from "./submit-repository.ts";

// RP-1: a broken project's page opens on its Error tab, first in the tab bar, naming each reason with its evidence; a
// healthy project has no Error tab and opens on Waiting. Shares the database with the other specs: it watches
// repositories no other spec uses and looks only at their pages.
test.describe.configure({ mode: "serial" });

const BROKEN = "example-org/error-tab-app";
const HEALTHY = "example-org/error-tab-healthy-app";
const RUN_URL = "https://forge.example.test/runs/ci-2026-11-24T10:00:00Z";
const DOCTOR_URL = "https://forge.example.test/checks/131";
const WIDTHS = [
  { width: 1280, height: 900 },
  { width: 390, height: 844 },
] as const;

function tabBar(page: Page) {
  return page.getByRole("navigation", { name: "Sections of this project" });
}

test("a broken project opens on its Error tab with every reason's evidence; a healthy one opens on Waiting", async ({ page }) => {
  await page.goto("/settings");
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
  for (const name of [BROKEN, HEALTHY]) {
    await submitRepository(page, name);
    await expect(page.getByRole("status").first()).toContainText(`${name} is now watched.`);
  }
  await scanUntilSettled(page, [BROKEN, HEALTHY]);
  await holdScanRefresh(page);

  for (const size of WIDTHS) {
    await page.setViewportSize(size);
    await page.goto(`/projects/${BROKEN}`);
    await expect(page.getByRole("heading", { name: BROKEN, level: 1 })).toBeVisible();
    const tabs = tabBar(page).locator("[data-tab]");
    await expect(tabs.first()).toHaveAttribute("data-tab", "error");
    await expect(tabBar(page).locator('[data-tab="error"]')).toHaveAttribute("aria-current", "page");
    await expect(tabBar(page).locator('[data-tab="error"] [data-slot="tab-bar-count"]')).toHaveText("2");

    const card = page.getByRole("region", { name: "Broken" });
    const reasons = card.getByRole("list", { name: "Why this project is broken" }).getByRole("listitem");
    await expect(reasons).toHaveCount(2);
    const ci = card.locator('[data-broken-reason="ci_failed"]');
    await expect(ci).toContainText("The last CI run on its main branch failed.");
    await expect(ci.getByRole("link", { name: "Open the failed run" })).toHaveAttribute("href", RUN_URL);
    const doctor = card.locator('[data-broken-reason="doctor_failing"]');
    await expect(doctor).toContainText("Its context doctor fails on the main branch.");
    await expect(doctor.getByRole("link", { name: "Open the doctor job" })).toHaveAttribute("href", DOCTOR_URL);
    // Nothing else of the page leaks into the Error tab.
    await expect(page.getByRole("region", { name: "Waiting for you" })).toHaveCount(0);

    await page.goto(`/projects/${HEALTHY}`);
    await expect(page.getByRole("heading", { name: HEALTHY, level: 1 })).toBeVisible();
    await expect(tabBar(page).locator('[data-tab="error"]')).toHaveCount(0);
    await expect(tabBar(page).locator('[data-tab="waiting"]')).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("region", { name: "Waiting for you" })).toBeVisible();
  }

  // A named tab of a broken project still opens that tab.
  await page.goto(`/projects/${BROKEN}?tab=waiting`);
  await expect(tabBar(page).locator('[data-tab="waiting"]')).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("region", { name: "Broken" })).toHaveCount(0);

  await page.goto(`/projects/${BROKEN}`);
  await expect(page.getByRole("region", { name: "Broken" })).toBeVisible();
  await captureEvidence(page, { name: "01-error-tab", target: (current) => current.locator("main") });
});
