import type { Page } from "@playwright/test";
import { authMessages } from "@softure-ai/auth";
import { expect, submitLogin, test } from "@softure-ai/testing/playwright";
import { captureEvidence } from "./capture-evidence.ts";
import { expectLayout, expectNoSidewaysScroll } from "./expect-layout.ts";
import { OWNER_EMAIL, OWNER_PASSWORD } from "./fixtures.ts";
import { holdScanRefresh } from "./hold-scan-refresh.ts";
import { scanUntilSettled } from "./scan-until-settled.ts";
import { submitRepository } from "./submit-repository.ts";

// MON-1: a project's Monitoring tab charts its ERROR and WARN log records per hour from the fake Grafana of
// e2e/fake-forge.ts (busy: errors 3 and 5, warnings 8 in the last 24 hours plus 20 more 30 hours back; quiet: nothing;
// blank: no Grafana folder). Shares the database with the other specs: it watches repositories no other spec uses.
test.describe.configure({ mode: "serial" });

const BUSY = "example-org/monitor-busy-app";
const QUIET = "example-org/monitor-quiet-app";
const BLANK = "example-org/monitor-blank-app";
const SERIES_ROUTE = /\/api\/projects\/example-org\/monitor-busy-app\/monitoring\/series\?window=/;

async function signIn(page: Page, path: string) {
  await page.goto(path);
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
}

function logsSection(page: Page) {
  return page.getByRole("region", { name: "Errors and warnings in the logs" });
}

test("the monitoring projects are watched and scanned", async ({ page }) => {
  await holdScanRefresh(page);
  await signIn(page, "/settings");
  for (const name of [BUSY, QUIET, BLANK]) {
    await submitRepository(page, name);
    await expect(page.getByRole("status").first()).toContainText(`${name} is now watched.`);
  }
  await scanUntilSettled(page, [BUSY, QUIET, BLANK]);
});

test.beforeEach(async ({ page }) => {
  await holdScanRefresh(page);
});

test("the tab charts both levels per hour, switches to 7 days in the address and reads again every minute", async ({ page }) => {
  await page.clock.install();
  await signIn(page, `/projects/${BUSY}`);
  const tabs = page.getByRole("navigation", { name: "Sections of this project" });
  // Monitoring comes right after Production.
  await expect(tabs.locator("[data-tab]")).toHaveText([/Waiting/, /Roadmaps/, /Changes/, /Routines/, /Production/, /Monitoring/, /Settings/]);
  await tabs.locator('[data-tab="monitoring"]').click();
  await expect(page).toHaveURL(new RegExp(`/projects/${BUSY}\\?tab=monitoring$`));

  const section = logsSection(page);
  const chart = section.locator('[data-monitoring-state="series"][data-window="24h"]');
  await expect(chart.locator("[data-monitoring-totals]")).toHaveText("8 ERROR and 8 WARN in the last 24 hours");
  await expect(chart.locator("figure figcaption")).toHaveText("ERROR and WARN log records per hour, last 24 hours");
  await expect(chart.locator("figure table tbody tr")).toHaveCount(24);
  await expect(chart.locator(".sft-chart-legend, figure ul").first()).toContainText("ERROR");
  await expect(chart.locator('path[data-series="error"]')).toHaveCount(1);
  await expect(chart.locator('path[data-series="warn"]')).toHaveCount(1);
  await expect(chart).toContainText(/Updated \d{1,2}:\d{2}/);
  const windows = section.getByRole("navigation", { name: "Time window" });
  await expect(windows.getByRole("link", { name: "24 hours" })).toHaveAttribute("aria-current", "page");

  // The refresh: one more read of the route after a minute on the page's clock, the chart still shown.
  const refreshed = page.waitForResponse((response) => SERIES_ROUTE.test(response.url()) && response.status() === 200);
  await page.clock.runFor(60_000);
  await refreshed;
  await expect(chart.locator("[data-monitoring-totals]")).toHaveText("8 ERROR and 8 WARN in the last 24 hours");

  await windows.getByRole("link", { name: "7 days" }).click();
  await expect(page).toHaveURL(new RegExp(`/projects/${BUSY}\\?tab=monitoring&window=7d$`));
  const week = section.locator('[data-monitoring-state="series"][data-window="7d"]');
  await expect(week.locator("[data-monitoring-totals]")).toHaveText("8 ERROR and 28 WARN in the last 7 days");
  await expect(week.locator("figure table tbody tr")).toHaveCount(168);
  await expect(windows.getByRole("link", { name: "7 days" })).toHaveAttribute("aria-current", "page");

  // A reload keeps the window from the address.
  await page.reload();
  await expect(logsSection(page).locator('[data-monitoring-state="series"][data-window="7d"]')).toBeVisible();
});

test("the chart fits a phone and a desktop without sideways scroll", async ({ page }) => {
  await signIn(page, `/projects/${BUSY}?tab=monitoring`);
  const section = logsSection(page);
  await expect(section.locator('[data-monitoring-state="series"]')).toBeVisible();
  for (const size of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size);
    await expectNoSidewaysScroll(page);
    await expectLayout([section, section.locator("figure")], ([card, figure]) => {
      expect(figure.x).toBeGreaterThanOrEqual(card.x);
      expect(figure.x + figure.width).toBeLessThanOrEqual(card.x + card.width + 0.5);
      expect(card.x + card.width).toBeLessThanOrEqual(size.width);
    });
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await captureEvidence(page, { name: "01-chart-24h", target: (current) => logsSection(current) });
  await page.goto(`/projects/${BUSY}?tab=monitoring&window=7d`);
  await expect(logsSection(page).locator('[data-monitoring-state="series"][data-window="7d"]')).toBeVisible();
  await captureEvidence(page, { name: "02-chart-7d", target: (current) => logsSection(current) });
});

test("a folder that logged nothing shows the empty state, and a project without a folder says so", async ({ page }) => {
  await signIn(page, `/projects/${QUIET}?tab=monitoring`);
  const quiet = logsSection(page).locator('[data-monitoring-state="empty"][data-window="24h"]');
  await expect(quiet).toContainText("Nothing was logged");
  await expect(quiet).toContainText("No ERROR or WARN log record in the last 24 hours.");
  await page.goto(`/projects/${QUIET}?tab=monitoring&window=7d`);
  await expect(logsSection(page).locator('[data-monitoring-state="empty"][data-window="7d"]')).toContainText("in the last 7 days.");
  await captureEvidence(page, { name: "03-empty", target: (current) => logsSection(current) });

  await page.goto(`/projects/${BLANK}?tab=monitoring`);
  await expect(logsSection(page).locator('[data-monitoring-state="no-folder"]')).toContainText("No Grafana folder found");
});

test("the route answers no counts without a session: the app sends the visitor to sign in", async ({ request }) => {
  // The proxy turns a request without a session cookie away before the route (whose own 401 the unit tests cover).
  const response = await request.get(`/api/projects/${BUSY}/monitoring/series?window=24h`, { maxRedirects: 0 });
  expect(response.status()).toBeGreaterThanOrEqual(300);
  expect(response.status()).toBeLessThan(400);
  expect(response.headers().location).toMatch(/\/login/);
});
