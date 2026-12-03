import type { Locator, Page } from "@playwright/test";
import { authMessages } from "@softure-ai/auth";
import { submitLogin } from "@softure-ai/testing/playwright";
import { expect, test } from "./test.ts";
import { captureEvidence } from "./capture-evidence.ts";
import { inboxEntryRows } from "./entry-rows.ts";
import { expectNoSidewaysScroll } from "./expect-layout.ts";
import { expectTouchTarget } from "./expect-touch-target.ts";
import { holdScanRefresh } from "./hold-scan-refresh.ts";
import { OWNER_EMAIL, OWNER_PASSWORD } from "./fixtures.ts";
import { closeEntry, openEntry, sendAnswer } from "./open-entry.ts";
import { scanUntilSettled } from "./scan-until-settled.ts";
import { submitRepository } from "./submit-repository.ts";

// The inbox in two tabs: Inbox (what the projects still list) and Answered earlier (answers whose entry left its
// project's queue, for a week). Shares the database with the other specs: it watches a repository no other spec uses
// and looks only at its rows; counts are read against the rows of the same page load.
test.describe.configure({ mode: "serial" });

const PROJECT = "example-org/answered-tab-app";
const SETTLED = "Approve the answered-tab onboarding copy";
const WAITING = "Pick the answered-tab trial length";
const HISTORY_LIST = "Answers whose entry has left the project's queue";

async function signIn(page: Page, path: string) {
  await page.goto(path);
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
}

function viewTabs(page: Page) {
  return page.getByRole("navigation", { name: "Inbox sections" });
}

test("an answer the project settled leaves the Inbox tab and is listed under Answered earlier", async ({ page }) => {
  await signIn(page, "/settings");
  await submitRepository(page, PROJECT);
  await expect(page.getByRole("status").first()).toContainText(`${PROJECT} is now watched.`);
  await scanUntilSettled(page, [PROJECT]);

  // The inbox opens on its Inbox tab, left of Answered earlier; the project's entries wait there.
  await page.goto("/inbox");
  await expect(viewTabs(page).getByRole("link")).toHaveText([/^Inbox/, /^Answered earlier/]);
  await expect(viewTabs(page).getByRole("link", { name: /^Inbox/ })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("navigation", { name: "Projects with entries" })).toBeVisible();
  const row = inboxEntryRows(page).filter({ hasText: SETTLED });
  const dialog = await openEntry(row);
  await dialog.getByRole("group", { name: "Your answer" }).getByRole("button", { name: "Yes" }).click();
  await sendAnswer(dialog);
  await expect(dialog.getByRole("link", { name: /^Yes · issue #\d+$/ })).toBeVisible();
  await closeEntry(dialog);

  // The project settles the answer on its next read: the entry leaves its queue and the answer moves to the tab.
  test.info().setTimeout(test.info().timeout + 60_000);
  const settled = page.getByRole("list", { name: HISTORY_LIST }).getByRole("listitem").filter({ hasText: SETTLED });
  await expect(async () => {
    await page.goto("/scan-status");
    await page.getByRole("button", { name: "Scan now" }).click();
    await page.goto("/inbox?view=answered");
    await expect(settled).toBeVisible({ timeout: 10_000 });
  }).toPass({ intervals: [1_000], timeout: 60_000 });

  // Answered earlier: the tab is the shown one, counts the answers it lists, and holds no inbox list.
  await expect(viewTabs(page).getByRole("link", { name: /^Answered earlier/ })).toHaveAttribute("aria-current", "page");
  await expect(settled).toContainText(PROJECT);
  await expect(async () => {
    const listed = await page.getByRole("list", { name: HISTORY_LIST }).getByRole("listitem").count();
    await expect(viewTabs(page).locator('[aria-current="page"] [data-slot=tab-bar-count]')).toHaveText(String(listed), { timeout: 1_000 });
    await expect(page.getByRole("region", { name: "Answered earlier", exact: true }).locator("[data-count]")).toHaveText(String(listed), { timeout: 1_000 });
  }).toPass();
  await expect(page.getByRole("list", { name: "Entries waiting for you, oldest first" })).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Projects with entries" })).toHaveCount(0);
  await captureEvidence(page, { name: "02-answered-earlier-tab", target: (current) => current.locator("main") });

  // Inbox: the other entry still waits; the settled answer is not listed there. A scan's end must not replace the
  // tab's navigation, so the scan refresh is held and the click waits for the new document.
  await holdScanRefresh(page);
  await page.waitForLoadState("load");
  await viewTabs(page).getByRole("link", { name: /^Inbox/ }).click();
  await page.waitForURL((url) => `${url.pathname}${url.search}` === "/inbox", { waitUntil: "load" });
  await expect(inboxEntryRows(page).filter({ hasText: WAITING })).toBeVisible();
  await expect(page.getByRole("list", { name: HISTORY_LIST })).toHaveCount(0);
  await expect(page.locator(`[data-answered^="${PROJECT}#"]`)).toHaveCount(0);
  await captureEvidence(page, { name: "01-inbox-tab", target: (current) => current.locator("main") });
});

/** The number at the end of the first match, 0 when nothing matches (an empty inbox shows no badge and no heading). */
async function readCount(locator: Locator): Promise<number> {
  if ((await locator.count()) === 0) {
    return 0;
  }
  const digits = /(\d+)\s*$/.exec((await locator.first().innerText()).trim());
  return digits?.[1] === undefined ? 0 : Number(digits[1]);
}

test("the Inbox tab counts the same waiting entries as the sidebar and the Waiting heading", async ({ page }) => {
  await signIn(page, "/inbox");
  // Other specs scan the shared database in parallel: read the counters of one page load together until they agree.
  await expect(async () => {
    await page.goto("/inbox");
    const sidebar = await readCount(page.getByRole("list", { name: "Main" }).getByRole("listitem").filter({ hasText: "Inbox" }));
    const tab = await readCount(viewTabs(page).locator('[aria-current="page"] [data-slot=tab-bar-count]'));
    const heading = await readCount(page.getByRole("region", { name: "Waiting for you", exact: true }).locator("[data-count]"));
    expect(tab).toBe(sidebar);
    expect(heading).toBe(sidebar);
  }).toPass({ intervals: [1_000], timeout: 30_000 });
});

test.describe("on a 390 px phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("both tabs are touch-sized and neither tab scrolls sideways", async ({ page }) => {
    await holdScanRefresh(page);
    await signIn(page, "/inbox");
    for (const link of await viewTabs(page).getByRole("link").all()) {
      await expectTouchTarget(link);
    }
    await expectNoSidewaysScroll(page);
    await page.waitForLoadState("load");
    await viewTabs(page).getByRole("link", { name: /^Answered earlier/ }).click();
    await page.waitForURL((url) => `${url.pathname}${url.search}` === "/inbox?view=answered", { waitUntil: "load" });
    await expect(page.getByRole("list", { name: HISTORY_LIST }).getByRole("listitem").filter({ hasText: SETTLED })).toBeVisible();
    await expectNoSidewaysScroll(page);
  });
});
