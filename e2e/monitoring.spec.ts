import type { Page } from "@playwright/test";
import { authMessages } from "@softure-ai/auth";
import { submitLogin } from "@softure-ai/testing/playwright";
import { expect, shown, test } from "./test.ts";
import { captureEvidence } from "./capture-evidence.ts";
import { expectLayout, expectNoSidewaysScroll } from "./expect-layout.ts";
import { OWNER_EMAIL, OWNER_PASSWORD } from "./fixtures.ts";
import { holdScanRefresh } from "./hold-scan-refresh.ts";
import { scanUntilSettled } from "./scan-until-settled.ts";
import { submitRepository } from "./submit-repository.ts";
import { expectOutboundLinks } from "./expect-outbound-links.ts";

// MON-1: a project's Monitoring tab charts its ERROR and WARN log records per hour from the fake Grafana of
// e2e/fake-forge.ts (busy: errors 3 and 5, warnings 8 in the last 24 hours plus 20 more 30 hours back; quiet: nothing;
// blank: no Grafana folder). Shares the database with the other specs: it watches repositories no other spec uses.
test.describe.configure({ mode: "serial" });

const BUSY = "example-org/monitor-busy-app";
const QUIET = "example-org/monitor-quiet-app";
const BLANK = "example-org/monitor-blank-app";
const ALERTS = "example-org/monitor-alerts-app";
const SERIES_ROUTE = /\/api\/projects\/example-org\/monitor-busy-app\/monitoring\/series\?window=/;
const LINES_ROUTE = /\/api\/projects\/example-org\/monitor-busy-app\/monitoring\/lines\?window=/;
const ALERTS_ROUTE = /\/api\/projects\/example-org\/monitor-alerts-app\/monitoring\/alerts$/;

async function signIn(page: Page, path: string) {
  await page.goto(path);
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
}

function logsSection(page: Page) {
  return page.getByRole("region", { name: "Errors and warnings in the logs" });
}

function linesSection(page: Page) {
  return page.getByRole("region", { name: "Latest error and warning log lines" });
}

function alertsSection(page: Page) {
  return page.getByRole("region", { name: "Alert rules" });
}

test("the monitoring projects are watched and scanned", async ({ page }) => {
  await holdScanRefresh(page);
  await signIn(page, "/settings");
  for (const name of [BUSY, QUIET, BLANK, ALERTS]) {
    await submitRepository(page, name);
    await expect(page.getByRole("status").first()).toContainText(`${name} is now watched.`);
  }
  await scanUntilSettled(page, [BUSY, QUIET, BLANK, ALERTS]);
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

// MON-2: under the chart, the newest ERROR and WARN log lines of the same window (busy: four in the last 24 hours on two
// services, one more 50 hours back with a message longer than the route keeps).
test("the lines section lists the newest lines of the window, opens one, links Explore and reads again every minute", async ({ page }) => {
  await page.clock.install();
  await signIn(page, `/projects/${BUSY}?tab=monitoring`);
  const section = linesSection(page);
  const list = section.locator('[data-log-lines-state="lines"][data-window="24h"]');
  await expect(list.locator("[data-log-lines-count]")).toHaveText("Newest lines from the last 24 hours: 4");
  const rows = list.getByRole("list", { name: "Latest ERROR and WARN log lines" }).locator("[data-log-line]");
  await expect(rows.locator("[data-log-message]")).toHaveText([
    "Payment sync failed: the upstream answered 502",
    "Slow answer from the catalogue (2.4 s)",
    /^Job runner stopped/,
    "Session store is nearly full",
  ]);
  await expect(rows.locator("[data-log-level]")).toHaveText(["ERROR", "WARN", "ERROR", "WARN"]);
  await expect(rows.locator("[data-log-service]")).toHaveText(["example-worker", "example-web", "example-worker", "example-web"]);
  await expect(rows.first().locator("[data-log-time]")).toHaveText(/\d{2}:\d{2}:\d{2}/);

  // Opening a row shows the whole message, its line breaks kept, and the exact time, level and service.
  const fatal = rows.nth(2);
  await fatal.locator("summary").click();
  await expect(fatal.locator("details")).toHaveAttribute("open", "");
  await expect(fatal.locator("[data-log-message]")).toHaveCSS("white-space", "pre-wrap");
  await expect(fatal.locator("[data-log-message]")).toContainText("at tick (loop.ts:7)");
  const details = fatal.getByRole("table", { name: /^Log line of / });
  await expect(details).toContainText("Level");
  await expect(details).toContainText("example-worker");

  const explore = list.locator("[data-log-lines-explore]");
  await expect(explore).toHaveText("Open in Grafana Explore (opens in a new tab)");
  await expect(explore).toHaveAttribute("target", "_blank");
  const exploreUrl = new URL((await explore.getAttribute("href")) ?? "");
  expect(exploreUrl.pathname).toMatch(/\/explore$/);
  expect(exploreUrl.searchParams.get("panes")).toContain('"from":"now-24h"');
  expect(exploreUrl.searchParams.get("panes")).toContain("warn|warning");

  // The refresh: one more read of the lines route after a minute on the page's clock, the list still shown.
  const refreshed = page.waitForResponse((response) => LINES_ROUTE.test(response.url()) && response.status() === 200);
  await page.clock.runFor(60_000);
  await refreshed;
  await expect(list.locator("[data-log-lines-count]")).toHaveText("Newest lines from the last 24 hours: 4");

  // The window switch moves both sections: 7 days adds the older line, its long message cut and marked so.
  await logsSection(page).getByRole("navigation", { name: "Time window" }).getByRole("link", { name: "7 days" }).click();
  const week = linesSection(page).locator('[data-log-lines-state="lines"][data-window="7d"]');
  await expect(week.locator("[data-log-lines-count]")).toHaveText("Newest lines from the last 7 days: 5");
  const oldest = week.locator("[data-log-line]").last();
  await expect(oldest.locator("[data-log-message]")).toHaveText(/^Report export failed: row data .*…$/);
  await oldest.locator("summary").click();
  await expect(oldest.getByRole("table", { name: /^Log line of / })).toContainText("Cut after 2,000 characters");
  expect(new URL((await week.locator("[data-log-lines-explore]").getAttribute("href")) ?? "").searchParams.get("panes")).toContain('"from":"now-7d"');
});

test("the lines fit a phone and a desktop without sideways scroll", async ({ page }) => {
  await signIn(page, `/projects/${BUSY}?tab=monitoring`);
  const section = linesSection(page);
  const rows = section.locator("[data-log-line]");
  await expect(rows).toHaveCount(4);
  for (const size of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size);
    await expectNoSidewaysScroll(page);
    await expectLayout([section, rows.first(), rows.first().locator("[data-log-level]")], ([card, row, level]) => {
      expect(row.x).toBeGreaterThanOrEqual(card.x);
      expect(row.x + row.width).toBeLessThanOrEqual(card.x + card.width + 0.5);
      expect(level.x + level.width).toBeLessThanOrEqual(row.x + row.width + 0.5);
      expect(card.x + card.width).toBeLessThanOrEqual(size.width);
    });
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await captureEvidence(page, { name: "04-lines-24h", target: (current) => linesSection(current) });
  await captureEvidence(page, {
    name: "05-line-open",
    target: (current) => linesSection(current),
    prepare: async (current) => {
      const row = linesSection(current).locator("[data-log-line]").nth(2);
      if ((await row.locator("details").getAttribute("open")) === null) {
        await row.locator("summary").click();
      }
      await expect(row.locator("details")).toHaveAttribute("open", "");
    },
  });
});

test("a folder that logged nothing lists no lines, and a project without a folder says so", async ({ page }) => {
  await signIn(page, `/projects/${QUIET}?tab=monitoring`);
  const quiet = linesSection(page).locator('[data-log-lines-state="empty"][data-window="24h"]');
  await expect(quiet).toContainText("Newest lines from the last 24 hours: 0");
  await expect(quiet).toContainText("No ERROR or WARN log record in the last 24 hours.");
  await expect(quiet.locator("[data-log-lines-explore]")).toBeVisible();
  await captureEvidence(page, { name: "06-lines-empty", target: (current) => linesSection(current) });

  await page.goto(`/projects/${BLANK}?tab=monitoring`);
  await expect(linesSection(page).locator('[data-log-lines-state="no-folder"]')).toContainText("No Grafana folder found");
});

// MON-3: first on the tab, every alert rule of the project's folder with its state, since when and history (alerts: one
// rule in every state; the error series' history is refused by the fake Grafana).
test("the alerts section lists every rule firing first, opens one to its history, links Grafana and reads again every minute", async ({ page }) => {
  await page.clock.install();
  await signIn(page, `/projects/${ALERTS}?tab=monitoring`);
  // The alert rules come first on the tab, before the chart and the log lines.
  const sections = shown(page.locator('[role="region"][aria-labelledby^="monitoring-"]'));
  await expect(sections).toHaveCount(3);
  await expect(sections.first()).toHaveAttribute("aria-labelledby", "monitoring-alerts");

  const list = alertsSection(page).locator('[data-alert-rules-state="rules"]');
  await expect(list.locator("[data-alert-rules-count]")).toHaveText("Rules: 5 · firing: 1");
  const rows = list.getByRole("list", { name: "Alert rules of the project's Grafana folder" }).locator("[data-alert-rule]");
  await expect(rows.locator("[data-alert-title]")).toHaveText([
    "Alerts app checkout failing",
    "Alerts app database probe",
    "Alerts app queue backlog",
    "Alerts app error series",
    "Alerts app silent",
  ]);
  await expect(rows.locator("[data-alert-state]")).toHaveText(["Firing", "Error", "Pending", "No data", "Normal"]);
  await expect(rows.locator("[data-alert-since]")).toHaveText([/^Since /, /^Since /, /^Since /, /^Since /, /^Since /]);

  // Opening the firing rule shows its state changes, newest first.
  const firing = rows.first();
  await firing.locator("summary").click();
  await expect(firing.locator("details")).toHaveAttribute("open", "");
  const changes = firing.getByRole("table", { name: "State changes of Alerts app checkout failing" });
  await expect(changes).toContainText("Firing");
  await expect(changes.getByText(/→/)).toHaveText(["Pending → Firing", "Normal → Pending"]);

  // A rule whose history Grafana refused keeps its state, and a rule that never changed says so.
  const refused = rows.nth(3);
  await refused.locator("summary").click();
  await expect(refused.getByRole("table", { name: "State changes of Alerts app error series" })).toContainText("Grafana did not give this rule's history.");
  const unchanged = rows.nth(1);
  await unchanged.locator("summary").click();
  await expect(unchanged.getByRole("table", { name: "State changes of Alerts app database probe" })).toContainText("No state change in the last 30 days.");

  const link = list.locator("[data-alert-rules-link]");
  await expect(link).toHaveText("Open the alert list in Grafana (opens in a new tab)");
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("href", /\/grafana\/alerting\/list\?search=namespace/);
  await expectOutboundLinks(page);

  // The refresh: one more read of the alerts route after a minute on the page's clock, the list still shown.
  const refreshed = page.waitForResponse((response) => ALERTS_ROUTE.test(response.url()) && response.status() === 200);
  await page.clock.runFor(60_000);
  await refreshed;
  await expect(list.locator("[data-alert-rules-count]")).toHaveText("Rules: 5 · firing: 1");
});

test("the alert rules fit a phone and a desktop without sideways scroll", async ({ page }) => {
  await signIn(page, `/projects/${ALERTS}?tab=monitoring`);
  const section = alertsSection(page);
  const rows = section.locator("[data-alert-rule]");
  await expect(rows).toHaveCount(5);
  for (const size of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size);
    await expectNoSidewaysScroll(page);
    await expectLayout([section, rows.first(), rows.first().locator("[data-alert-state]")], ([card, row, state]) => {
      expect(row.x).toBeGreaterThanOrEqual(card.x);
      expect(row.x + row.width).toBeLessThanOrEqual(card.x + card.width + 0.5);
      expect(state.x + state.width).toBeLessThanOrEqual(row.x + row.width + 0.5);
      expect(card.x + card.width).toBeLessThanOrEqual(size.width);
    });
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await captureEvidence(page, { name: "07-alerts", target: (current) => alertsSection(current) });
  await captureEvidence(page, {
    name: "08-alert-open",
    target: (current) => alertsSection(current),
    prepare: async (current) => {
      const row = alertsSection(current).locator("[data-alert-rule]").first();
      if ((await row.locator("details").getAttribute("open")) === null) {
        await row.locator("summary").click();
      }
      await expect(row.locator("details")).toHaveAttribute("open", "");
    },
  });
});

test("a project without a folder lists no alert rules and says so", async ({ page }) => {
  await signIn(page, `/projects/${BLANK}?tab=monitoring`);
  const blank = alertsSection(page).locator('[data-alert-rules-state="no-folder"]');
  await expect(blank).toContainText("No Grafana folder found");
  await expect(blank).toContainText("Set the folder on the Settings tab.");
});

test("the routes answer no logs without a session: the app sends the visitor to sign in", async ({ request }) => {
  // The proxy turns a request without a session cookie away before the route (whose own 401 the unit tests cover).
  for (const route of ["series?window=24h", "lines?window=24h", "alerts"]) {
    const response = await request.get(`/api/projects/${BUSY}/monitoring/${route}`, { maxRedirects: 0 });
    expect(response.status()).toBeGreaterThanOrEqual(300);
    expect(response.status()).toBeLessThan(400);
    expect(response.headers().location).toMatch(/\/login/);
  }
});
