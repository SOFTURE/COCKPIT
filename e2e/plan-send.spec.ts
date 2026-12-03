import type { APIRequestContext, Locator, Page } from "@playwright/test";
import { authMessages } from "@softure-ai/auth";
import { submitLogin } from "@softure-ai/testing/playwright";
import { expect, test } from "./test.ts";
import { addRoutine } from "./add-routine.ts";
import { captureEvidence } from "./capture-evidence.ts";
import { expectLayout, expectNoSidewaysScroll } from "./expect-layout.ts";
import { expectTouchTarget } from "./expect-touch-target.ts";
import { holdScanRefresh } from "./hold-scan-refresh.ts";
import { FAKE_FORGE_PORT, OWNER_EMAIL, OWNER_PASSWORD, SEND_REPOSITORIES } from "./fixtures.ts";
import { CHECKED_AT, scanUntilSettled } from "./scan-until-settled.ts";
import { submitGroup } from "./submit-group.ts";
import { submitRepository } from "./submit-repository.ts";
import { waitForHydration } from "./wait-for-hydration.ts";

// The Board's "Send to work" (PL-3): the owner picks items of three projects and sends them; the two projects with the
// cockpit label get one issue each with the promotion marker and their routines fired, the cards move to Sent with
// their issue; the project without the label fails with a Retry and its card stays in Next. An item promoted on its
// roadmap page (in another tab) while picked is reported as already sent, with no second issue. The board is shared by every spec, so
// this one watches its own projects (ship-works) in a group of their own and filters the board by it.
test.describe.configure({ mode: "serial" });

const GROUP = "Ship desk";
const [SHIP_APP, SHIP_WEB, SHIP_BARE] = SEND_REPOSITORIES;
const APP_TRIGGER = "trig_e2e_ship_app";
const WEB_TRIGGER = "trig_e2e_ship_web";
type ColumnName = "Backlog" | "Next" | "Sent";
let groupAddress = "";

async function signIn(page: Page, path: string) {
  await page.goto(path);
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
}

async function listIssues(request: APIRequestContext, fullName: string) {
  const answer = await request.get(`http://127.0.0.1:${String(FAKE_FORGE_PORT)}/__issues/${fullName}`);
  return (await answer.json()) as { number: number; body: string; labels: string[] }[];
}

async function listFires(request: APIRequestContext, trigger: string) {
  const answer = await request.get(`http://127.0.0.1:${String(FAKE_FORGE_PORT)}/__fires/${trigger}`);
  return (await answer.json()) as { text: unknown; status: number }[];
}

function column(page: Page, name: ColumnName): Locator {
  return page.getByRole("region", { name, exact: true });
}

/** Opens a folded Backlog group; a re-render after a move keeps it open, so it is clicked only while closed. */
async function openGroup(page: Page, project: string, slug: string): Promise<Locator> {
  const group = column(page, "Backlog").locator(`[data-roadmap-group="${project}#${slug}"]`);
  const details = group.locator("details");
  await expect(async () => {
    if (!(await details.evaluate((element) => (element as HTMLDetailsElement).open))) {
      await group.locator("summary").click();
    }
    await expect(group.locator("[data-card]").first()).toBeVisible({ timeout: 1_000 });
  }).toPass();
  return group;
}

/** Moves a Backlog card to Next with its menu; the press before hydration does nothing, so it is retried. */
async function pickItem(page: Page, project: string, slug: string, id: string) {
  const group = await openGroup(page, project, slug);
  const trigger = group.getByRole("button", { name: `Move ${id} to…` });
  await waitForHydration(trigger);
  const item = page.getByRole("menuitem", { name: "Next", exact: true });
  await expect(async () => {
    if (!(await item.isVisible())) {
      await trigger.click();
    }
    await expect(item).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await item.click();
  await expect(column(page, "Next").locator(`[data-card="${id}"]`)).toBeVisible();
}

/** The card IDs shown in a column, in order; the column re-renders after a send, so the read is polled. */
async function expectCards(page: Page, name: ColumnName, ids: readonly string[]) {
  const target = column(page, name);
  await expect(target.locator("[data-count]")).toHaveText(String(ids.length));
  await expect(async () => {
    expect(await target.locator("[data-card]").evaluateAll((elements) => elements.map((element) => element.getAttribute("data-card")))).toEqual(ids);
  }).toPass();
}

/** Opens the send dialog from Next; the press before hydration does nothing, so it is retried. */
async function openSendDialog(page: Page): Promise<Locator> {
  const button = column(page, "Next").getByRole("button", { name: "Send to work" });
  await waitForHydration(button);
  const dialog = page.getByRole("alertdialog");
  await expect(async () => {
    if (!(await dialog.isVisible())) {
      await button.click();
    }
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass();
  return dialog;
}

function sendItem(dialog: Locator, id: string): Locator {
  return dialog.locator(`[data-send-item="${id}"]`);
}

test("the owner sends the picks of three projects to work and sees each result", async ({ page, request }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, "/settings");
  await submitGroup(page, GROUP, "ship-works");
  await expect(page.getByRole("region", { name: "Project groups" }).locator("[data-group-result]")).toContainText(`The group ${GROUP} was added.`);
  for (const fullName of SEND_REPOSITORIES) {
    await submitRepository(page, fullName);
    await expect(page.getByRole("region", { name: "Watched repositories" }).getByRole("status").first()).toContainText(`${fullName} is now watched.`);
  }
  await addRoutine(page, SHIP_APP, APP_TRIGGER);
  await addRoutine(page, SHIP_WEB, WEB_TRIGGER);
  await scanUntilSettled(page, { [SHIP_APP]: CHECKED_AT, [SHIP_WEB]: CHECKED_AT, [SHIP_BARE]: CHECKED_AT });

  await page.goto("/plan");
  await page.getByRole("button", { name: /^Group:\s*All projects/ }).click();
  await page.getByRole("menuitemradio", { name: GROUP }).click();
  await expect(page).toHaveURL(/\/plan\?group=\d+/);
  groupAddress = `?group=${new URL(page.url()).searchParams.get("group") ?? ""}`;
  await expect(column(page, "Backlog").locator("[data-count]")).toHaveText("4");
  // Nothing picked: the button is there and off.
  await expect(column(page, "Next").getByRole("button", { name: "Send to work" })).toBeDisabled();

  await pickItem(page, SHIP_APP, "hull-v2", "HL-1");
  await pickItem(page, SHIP_WEB, "deck-v2", "DK-1");
  await pickItem(page, SHIP_BARE, "mast-v2", "MS-1");
  await expectCards(page, "Next", ["HL-1", "DK-1", "MS-1"]);

  // The confirmation lists the picks by project and says what happens; Cancel sends nothing.
  let dialog = await openSendDialog(page);
  await expect(dialog).toContainText("Send the items in Next to work?");
  await expect(dialog).toContainText("Each item becomes one cockpit issue in its project, and COCKPIT wakes that project's routines.");
  await expect(async () => {
    expect(await dialog.locator("[data-send-project]").evaluateAll((elements) => elements.map((element) => element.getAttribute("data-send-project")))).toEqual([SHIP_APP, SHIP_WEB, SHIP_BARE]);
  }).toPass();
  await expect(sendItem(dialog, "HL-1")).toContainText("the hull is welded");
  await captureEvidence(page, { name: "01-send-confirm", target: (current) => current.getByRole("alertdialog") });
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toHaveCount(0);
  expect(await listIssues(request, SHIP_APP)).toEqual([]);

  // Send: each item's result, one issue per item in the labelled projects, the unlabelled one fails with a Retry.
  dialog = await openSendDialog(page);
  await dialog.getByRole("button", { name: "Send", exact: true }).click();
  await expect(dialog).toHaveAttribute("data-send-dialog", "done");
  await expect(sendItem(dialog, "HL-1").getByRole("link", { name: "Sent · issue #1" })).toBeVisible();
  await expect(sendItem(dialog, "DK-1").getByRole("link", { name: "Sent · issue #1" })).toBeVisible();
  await expect(sendItem(dialog, "MS-1")).toHaveAttribute("data-send-status", "failed");
  await expect(sendItem(dialog, "MS-1")).toContainText("The project has no cockpit label, so no issue was created.");
  const retry = sendItem(dialog, "MS-1").getByRole("button", { name: "Retry sending MS-1" });
  await expect(retry).toBeVisible();
  await captureEvidence(page, { name: "02-send-results", target: (current) => current.getByRole("alertdialog") });

  const appIssues = await listIssues(request, SHIP_APP);
  expect(appIssues).toHaveLength(1);
  expect(appIssues[0]?.labels).toEqual(["cockpit"]);
  expect(appIssues[0]?.body).toContain('<!-- cockpit-promote: {"roadmap":"hull-v2","item":"HL-1"} -->');
  const webIssues = await listIssues(request, SHIP_WEB);
  expect(webIssues).toHaveLength(1);
  expect(webIssues[0]?.body).toContain('<!-- cockpit-promote: {"roadmap":"deck-v2","item":"DK-1"} -->');
  expect(await listIssues(request, SHIP_BARE)).toEqual([]);
  // Each new issue woke its project's routine once.
  await expect.poll(async () => (await listFires(request, APP_TRIGGER)).map((fire) => fire.status)).toEqual([200]);
  await expect.poll(async () => (await listFires(request, WEB_TRIGGER)).map((fire) => fire.status)).toEqual([200]);

  // Retry sends only that item again; the label is still missing, so it fails again and creates nothing.
  await retry.click();
  await expect(retry).toHaveText("Retry");
  await expect(retry).toBeEnabled();
  await expect(sendItem(dialog, "MS-1")).toHaveAttribute("data-send-status", "failed");
  expect(await listIssues(request, SHIP_BARE)).toEqual([]);

  // Closed: the sent cards are in Sent with their issue, the failed one stays in Next.
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toHaveCount(0);
  await expectCards(page, "Next", ["MS-1"]);
  await expectCards(page, "Sent", ["HL-1", "DK-1"]);
  await column(page, "Sent").getByRole("button", { name: "Open HL-1" }).click();
  const details = page.getByRole("dialog");
  await expect(details.locator("[data-card-issue]")).toHaveAttribute("data-card-issue", "1");
  await expect(details.getByRole("link", { name: "#1" })).toHaveAttribute("href", /\/issues\/1$/);
  await page.keyboard.press("Escape");
  await expect(details).toHaveCount(0);
  await captureEvidence(page, { name: "03-board-after-send", target: (current) => current.locator("main") });
});

test("an item already promoted while picked is reported as already sent, with no second issue", async ({ page, request }) => {
  test.skip(groupAddress === "", "the first test sets up the group and the projects");
  await page.setViewportSize({ width: 1280, height: 900 });
  // The board shown before the promotion is kept as it is: other specs' scans store the forge's issues, which would
  // move HL-2 to Sent on any reload, so this page never reloads and its Send goes out with HL-2 still in Next.
  await holdScanRefresh(page);
  await signIn(page, `/plan${groupAddress}`);
  await pickItem(page, SHIP_APP, "hull-v2", "HL-2");
  await expectCards(page, "Next", ["MS-1", "HL-2"]);

  // Promoted on its roadmap page meanwhile, in a second tab: the issue exists, the open board does not know it.
  const roadmapPage = await page.context().newPage();
  await roadmapPage.setViewportSize({ width: 1280, height: 900 });
  await roadmapPage.goto(`/projects/${SHIP_APP}/roadmaps/hull-v2`);
  const row = roadmapPage.getByRole("list", { name: "Roadmap items, in roadmap order" }).locator('[data-item="HL-2"]');
  await row.getByRole("button", { name: "Promote HL-2 to work" }).click();
  await roadmapPage.getByRole("alertdialog").getByRole("button", { name: "Send" }).click();
  await expect(row.getByRole("link", { name: "Sent to work · issue #2" })).toBeVisible();
  expect(await listIssues(request, SHIP_APP)).toHaveLength(2);
  await roadmapPage.close();

  await expectCards(page, "Next", ["MS-1", "HL-2"]);
  const dialog = await openSendDialog(page);
  await dialog.getByRole("button", { name: "Send", exact: true }).click();
  await expect(dialog).toHaveAttribute("data-send-dialog", "done");
  await expect(sendItem(dialog, "HL-2").getByRole("link", { name: "Already sent · issue #2" })).toBeVisible();
  await expect(sendItem(dialog, "MS-1")).toHaveAttribute("data-send-status", "failed");
  // No second issue, and the board's send fired nothing more (the roadmap page's promotion fired once).
  expect(await listIssues(request, SHIP_APP)).toHaveLength(2);
  await expect.poll(async () => (await listFires(request, APP_TRIGGER)).length).toBe(2);
  await dialog.getByRole("button", { name: "Close" }).click();
  await expectCards(page, "Next", ["MS-1"]);
  await expectCards(page, "Sent", ["HL-1", "HL-2", "DK-1"]);
});

test("below 1280 px Send to work sits on the Next tab and the dialog fits the phone", async ({ page }) => {
  test.skip(groupAddress === "", "the first test sets up the group and the projects");
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, `/plan${groupAddress}`);
  const tabs = page.getByRole("navigation", { name: "Board columns" });
  // Next holds MS-1, so it is the tab shown first.
  await expect(tabs.getByRole("link", { name: /^Next/ })).toHaveAttribute("aria-current", "page");
  const button = column(page, "Next").getByRole("button", { name: "Send to work" });
  await expectTouchTarget(button);
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await expectNoSidewaysScroll(page);
    await expectLayout([column(page, "Next"), button], ([section, control]) => {
      expect(control.x).toBeGreaterThanOrEqual(section.x);
      expect(control.x + control.width).toBeLessThanOrEqual(section.x + section.width);
    });
  }
  await page.emulateMedia({ colorScheme: "light" });
  const dialog = await openSendDialog(page);
  await expect(sendItem(dialog, "MS-1")).toBeVisible();
  await expectTouchTarget(dialog.getByRole("button", { name: "Send", exact: true }));
  await expectLayout([dialog], ([box]) => {
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
  });
  await expectNoSidewaysScroll(page);
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toHaveCount(0);
});
