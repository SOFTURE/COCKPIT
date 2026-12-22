import { authMessages } from "@softure-ai/auth";
import type { Locator, Page } from "@playwright/test";
import { submitLogin } from "@softure-ai/testing/playwright";
import { expect, shown, test } from "./test.ts";
import { captureEvidence } from "./capture-evidence.ts";
import { expectTouchTarget } from "./expect-touch-target.ts";
import { holdScanRefresh } from "./hold-scan-refresh.ts";
import { OWNER_EMAIL, OWNER_PASSWORD } from "./fixtures.ts";
import { scanUntilSettled } from "./scan-until-settled.ts";
import { submitRepository } from "./submit-repository.ts";
import { waitForHydration } from "./wait-for-hydration.ts";

// GH-2: an admin sets the Grafana folder a project's health is read from on its Settings tab, the next scan reads it,
// and turning health off makes the chip disappear. The database is shared: the project is watched by this spec only
// (no rules file, no folder by its name, so it shows no health until its folder is set). Serial steps, each under the
// default test budget under the CI's load.
test.describe.configure({ mode: "serial" });

const PROJECT = "example-org/omega-health-app";
/** How long one scan may take to reach the project once Scan now is pressed (FR-3). */
const SCAN_READ_MS = 15_000;
/** How long the presses of Scan now may take together. */
const SCAN_RETRY_MS = 45_000;

// The Settings tab's controls stay on screen across server writes: no scan end of another spec may reload the page.
test.beforeEach(async ({ page }) => {
  await holdScanRefresh(page);
});

async function signIn(page: Page, path: string) {
  await page.goto(path);
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
}

function healthCard(page: Page): Locator {
  return page.getByRole("region", { name: "Health", exact: true });
}

function folderField(page: Page): Locator {
  return healthCard(page).getByRole("textbox", { name: "Grafana folder" });
}

function source(page: Page): Locator {
  return healthCard(page).locator("[data-health-setting-source]");
}

function projectRow(page: Page): Locator {
  return shown(page.locator(`[data-project="${PROJECT}"]`));
}

async function openSettingsTab(page: Page) {
  await page.goto(`/projects/${PROJECT}?tab=settings`);
  await waitForHydration(folderField(page));
}

async function saveFolder(page: Page, value: string) {
  await folderField(page).fill(value);
  await healthCard(page).getByRole("button", { name: "Save" }).click();
}

/** Presses Scan now until the project's row on the projects list shows what `check` expects (a scan read it). */
async function scanUntil(page: Page, check: (row: Locator) => Promise<void>) {
  test.info().setTimeout(test.info().timeout + SCAN_RETRY_MS);
  await expect(async () => {
    await page.goto("/scan-status");
    await page.getByRole("button", { name: "Scan now" }).click();
    await expect(async () => {
      await page.goto("/projects");
      await expect(projectRow(page)).toHaveCount(1, { timeout: 2_000 });
      await check(projectRow(page));
    }).toPass({ intervals: [1_000], timeout: SCAN_READ_MS });
  }).toPass({ intervals: [1_000], timeout: SCAN_RETRY_MS });
}

test("a project without a folder shows no health and a malformed folder UID is refused, at 1280 px", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, "/settings");
  await submitRepository(page, PROJECT);
  await expect(page.getByRole("region", { name: "Watched repositories" }).getByRole("status").first()).toContainText(`${PROJECT} is now watched.`);
  await scanUntilSettled(page, [PROJECT]);
  await page.goto("/projects");
  await expect(projectRow(page)).toHaveCount(1);
  await expect(projectRow(page).locator("[data-health]")).toHaveCount(0);

  await openSettingsTab(page);
  await expect(source(page)).toHaveText("No folder found: neither a rules file nor a folder named after the repository.");
  await expect(folderField(page)).toHaveValue("");
  await expect(folderField(page)).toHaveAttribute("placeholder", "Automatic");
  await expect(healthCard(page).getByRole("switch", { name: "Read health" })).toBeChecked();

  await saveFolder(page, "omega alerts");
  await expect(healthCard(page).getByText("A folder UID has only letters, digits, - and _, at most 40.")).toBeVisible();
  await expect(folderField(page)).toHaveAttribute("aria-invalid", "true");
  await page.reload();
  await waitForHydration(folderField(page));
  await expect(folderField(page)).toHaveValue("");
});

test("an admin sets the folder by hand and the next scan reads it, at 1280 px", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, `/projects/${PROJECT}?tab=settings`);
  await waitForHydration(folderField(page));
  await saveFolder(page, "omega-alerts");
  const folderRow = healthCard(page).getByRole("listitem").filter({ hasText: "Grafana folder" });
  await expect(folderRow.locator("[data-settings-row-status]")).toHaveText("Saved");
  await expect(source(page)).toHaveText("Folder omega-alerts, set by hand: read at the next scan.");

  await scanUntil(page, (row) => expect(row.locator('[data-health="healthy"]')).toHaveText("Healthy", { timeout: 1_000 }));

  await openSettingsTab(page);
  await expect(folderField(page)).toHaveValue("omega-alerts");
  await expect(source(page)).toHaveText("Folder omega-alerts alerts, set by hand");
  await page.goto(`/projects/${PROJECT}?tab=production`);
  await expect(page.getByRole("region", { name: "Health" }).locator('[data-detail="health-source"]')).toContainText("Folder omega-alerts alerts, set by hand");
  await openSettingsTab(page);
  await captureEvidence(page, { name: "01-health-settings-set", target: (current) => healthCard(current) });
});

test("an admin turns health off and the chip disappears at the next scan, at 1280 px", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, `/projects/${PROJECT}?tab=settings`);
  await waitForHydration(folderField(page));
  const toggle = healthCard(page).getByRole("switch", { name: "Read health" });
  await folderField(page).fill("typed-not-saved");
  await toggle.click();
  const enabledRow = healthCard(page).getByRole("listitem").filter({ hasText: "Read health" });
  await expect(enabledRow.locator("[data-settings-row-status]")).toHaveText("Saved");
  await expect(toggle).not.toBeChecked();
  await expect(source(page)).toHaveText("Off: this project shows no health.");
  // Saving the switch keeps a folder typed but not saved yet.
  await expect(folderField(page)).toHaveValue("typed-not-saved");

  await scanUntil(page, (row) => expect(row.locator("[data-health]")).toHaveCount(0, { timeout: 1_000 }));
  await page.goto(`/projects/${PROJECT}`);
  await expect(shown(page.locator('[data-tab="production"]'))).toHaveCount(0);
  await openSettingsTab(page);
  // Off keeps the folder set by hand, for when health is turned back on.
  await expect(folderField(page)).toHaveValue("omega-alerts");
  await captureEvidence(page, { name: "02-health-settings-off", target: (current) => healthCard(current) });
});

test("the Health card's controls are touch targets and a refusal names the field on a phone, at 390 px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, `/projects/${PROJECT}?tab=settings`);
  await waitForHydration(folderField(page));
  await expectTouchTarget(folderField(page));
  await expectTouchTarget(healthCard(page).getByRole("button", { name: "Save" }));
  await expectTouchTarget(healthCard(page).getByRole("switch", { name: "Read health" }));
  await expect.poll(async () => (await folderField(page).boundingBox())?.width ?? 0).toBeGreaterThan(200);
  await saveFolder(page, "a".repeat(41));
  await expect(healthCard(page).getByText("A folder UID has only letters, digits, - and _, at most 40.")).toBeVisible();
  // The page never scrolls sideways.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
