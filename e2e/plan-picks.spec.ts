import { authMessages } from "@softure-ai/auth";
import type { Locator, Page } from "@playwright/test";
import { submitLogin } from "@softure-ai/testing/playwright";
import { expect, test } from "./test.ts";
import { captureEvidence } from "./capture-evidence.ts";
import { expectLayout, expectNoSidewaysScroll } from "./expect-layout.ts";
import { expectTouchTarget } from "./expect-touch-target.ts";
import { OWNER_EMAIL, OWNER_PASSWORD, PICK_REPOSITORIES } from "./fixtures.ts";
import { CHECKED_AT, scanUntilSettled } from "./scan-until-settled.ts";
import { submitGroup } from "./submit-group.ts";
import { submitRepository } from "./submit-repository.ts";
import { waitForHydration } from "./wait-for-hydration.ts";

// The Board's picks (PL-2): the owner moves items of two projects from Backlog to Next with the "Move to…" menu,
// orders Next with the keyboard, finds the same order after a reload, and moves one back; on a phone the menu works
// from the tabs. The board is shared by every spec, so this one watches its own projects (crate-works) in a group of
// their own and filters the board by it.
test.describe.configure({ mode: "serial" });

const GROUP = "Crate desk";
const [CRATE_APP, CRATE_WEB] = PICK_REPOSITORIES;
type ColumnName = "Backlog" | "Next";
let groupAddress = "";

async function signIn(page: Page, path: string) {
  await page.goto(path);
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
}

function column(page: Page, name: ColumnName): Locator {
  return page.getByRole("region", { name, exact: true });
}

function roadmapGroup(page: Page, project: string, slug: string): Locator {
  return column(page, "Backlog").locator(`[data-roadmap-group="${project}#${slug}"]`);
}

/** Opens a folded Backlog group; a re-render after a move keeps it open, so it is clicked only while closed. */
async function openGroup(group: Locator) {
  const details = group.locator("details");
  await expect(async () => {
    if (!(await details.evaluate((element) => (element as HTMLDetailsElement).open))) {
      await group.locator("summary").click();
    }
    await expect(group.locator("[data-card]").first()).toBeVisible({ timeout: 1_000 });
  }).toPass();
}

/** The card IDs shown in Next, in order; the list re-renders after each move, so the read is polled. */
async function expectNext(page: Page, ids: readonly string[]) {
  const next = column(page, "Next");
  await expect(next.locator("[data-count]")).toHaveText(String(ids.length));
  await expect(async () => {
    expect(await next.locator("[data-card]").evaluateAll((elements) => elements.map((element) => element.getAttribute("data-card")))).toEqual(ids);
  }).toPass();
}

/** Opens a card's "Move to…" menu and picks a column; the press before hydration does nothing, so it is retried. */
async function moveTo(page: Page, scope: Locator, id: string, target: "Backlog" | "Next") {
  const trigger = scope.getByRole("button", { name: `Move ${id} to…` });
  await waitForHydration(trigger);
  const item = page.getByRole("menuitem", { name: target, exact: true });
  await expect(async () => {
    if (!(await item.isVisible())) {
      await trigger.click();
    }
    await expect(item).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await item.click();
}

test("the owner moves items of two projects to Next, orders them with the keyboard and moves one back", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, "/settings");
  await submitGroup(page, GROUP, "crate-works");
  await expect(page.getByRole("region", { name: "Project groups" }).locator("[data-group-result]")).toContainText(`The group ${GROUP} was added.`);
  for (const fullName of PICK_REPOSITORIES) {
    await submitRepository(page, fullName);
    await expect(page.getByRole("region", { name: "Watched repositories" }).getByRole("status").first()).toContainText(`${fullName} is now watched.`);
  }
  await scanUntilSettled(page, { [CRATE_APP]: CHECKED_AT, [CRATE_WEB]: CHECKED_AT });

  await page.goto("/plan");
  await page.getByRole("button", { name: /^Group:\s*All projects/ }).click();
  await page.getByRole("menuitemradio", { name: GROUP }).click();
  await expect(page).toHaveURL(/\/plan\?group=\d+/);
  // Only the group: the filter's link also keeps the column shown then, which the later test must choose itself.
  groupAddress = `?group=${new URL(page.url()).searchParams.get("group") ?? ""}`;
  await expect(column(page, "Backlog").locator("[data-count]")).toHaveText("4");
  await expectNext(page, []);

  // Backlog → Next with the menu: one item of each project; each lands last.
  const crateApp = roadmapGroup(page, CRATE_APP, "crate-v2");
  await openGroup(crateApp);
  await moveTo(page, crateApp, "CR-2", "Next");
  await expectNext(page, ["CR-2"]);
  const crateWeb = roadmapGroup(page, CRATE_WEB, "shop-v2");
  await openGroup(crateWeb);
  await moveTo(page, crateWeb, "SH-1", "Next");
  await expectNext(page, ["CR-2", "SH-1"]);
  await expect(column(page, "Backlog").locator("[data-count]")).toHaveText("2");
  await expect(column(page, "Backlog").locator("[data-card=CR-2], [data-card=SH-1]")).toHaveCount(0);

  // Each card in Next names its project and roadmap; the card it is in is off in its menu.
  const next = column(page, "Next");
  await expect(next.locator("[data-card=CR-2] [data-card-group]")).toHaveText("crate-app · Crate v2");
  await expect(next.locator("[data-card=SH-1] [data-card-group]")).toHaveText("crate-web · Shop v2");

  // The keyboard: pick SH-1 up by its handle, move it up, drop it.
  const handle = next.getByRole("button", { name: "Reorder SH-1" });
  await waitForHydration(handle);
  const list = next.getByRole("list", { name: "Next, in your order" });
  await handle.focus();
  await page.keyboard.press("Space");
  // Each key waits for the list to answer: lifted, then moved (the screen reader's announcement), then dropped.
  await expect(list).toHaveAttribute("data-sorting", /.*/);
  // The list starts listening for the arrows a moment after the lift, so an arrow too early is pressed again; the
  // screen reader's announcement says when the move landed.
  const moved = page.getByText("SH-1 moved to position 1 of 2.", { exact: true });
  await expect(async () => {
    if ((await moved.count()) === 0) {
      await page.keyboard.press("ArrowUp");
    }
    await expect(moved).toBeAttached({ timeout: 1_000 });
  }).toPass();
  await page.keyboard.press("Space");
  await expect(list).not.toHaveAttribute("data-sorting");
  await expectNext(page, ["SH-1", "CR-2"]);

  // The order is kept in COCKPIT: a reload shows the same.
  await expect(async () => {
    await page.reload();
    await expectNext(page, ["SH-1", "CR-2"]);
  }).toPass();

  // At 1280 px a Next card keeps the column's width: its handle and menu share the line above it, inside the column.
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await expectLayout(
      [next, next.getByRole("button", { name: "Reorder CR-2" }), next.getByRole("button", { name: "Open CR-2" }), next.getByRole("button", { name: "Move CR-2 to…" })] as const,
      ([section, grip, card, menu]) => {
        expect(Math.abs(grip.y - menu.y)).toBeLessThanOrEqual(2);
        expect(grip.y + grip.height).toBeLessThanOrEqual(card.y + 1);
        expect(Math.abs(grip.x - card.x)).toBeLessThanOrEqual(1);
        expect(menu.x + menu.width).toBeLessThanOrEqual(card.x + card.width + 1);
        expect(card.x + card.width).toBeLessThanOrEqual(section.x + section.width);
        expect(card.width).toBeGreaterThanOrEqual(section.width * 0.7);
      },
    );
    await expectNoSidewaysScroll(page);
  }
  await page.emulateMedia({ colorScheme: "light" });
  await captureEvidence(page, { name: "01-next-ordered", target: (current) => current.locator("main") });

  // Next → Backlog: CR-2 goes back under its roadmap.
  await moveTo(page, next, "CR-2", "Backlog");
  await expectNext(page, ["SH-1"]);
  await openGroup(crateApp);
  await expect(async () => {
    expect(await crateApp.locator("[data-card]").evaluateAll((elements) => elements.map((element) => element.getAttribute("data-card")))).toEqual(["CR-1", "CR-2"]);
  }).toPass();
});

test("below 1280 px the menu moves cards from the column tabs", async ({ page }) => {
  test.skip(groupAddress === "", "the first test sets up the group and the picks");
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, `/plan${groupAddress}`);
  const tabs = page.getByRole("navigation", { name: "Board columns" });
  // Next holds SH-1, so it is the tab shown first.
  await expect(tabs.getByRole("link", { name: /^Next/ })).toHaveAttribute("aria-current", "page");
  await expectNext(page, ["SH-1"]);
  const next = column(page, "Next");
  await expectTouchTarget(next.getByRole("button", { name: "Move SH-1 to…" }));
  await expectTouchTarget(next.getByRole("button", { name: "Reorder SH-1" }));
  await expectNoSidewaysScroll(page);

  // From Backlog's tab, CR-1 goes to Next; Next's tab shows it after SH-1.
  await tabs.getByRole("link", { name: /^Backlog/ }).click();
  await expect(page).toHaveURL(/[?&]column=backlog/);
  const crateApp = roadmapGroup(page, CRATE_APP, "crate-v2");
  await openGroup(crateApp);
  await expectTouchTarget(crateApp.getByRole("button", { name: "Move CR-1 to…" }));
  await moveTo(page, crateApp, "CR-1", "Next");
  await expect(column(page, "Backlog").locator("[data-count]")).toHaveText("2");
  await tabs.getByRole("link", { name: /^Next/ }).click();
  await expect(page).toHaveURL(/[?&]column=next/);
  await expectNext(page, ["SH-1", "CR-1"]);
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await expectNoSidewaysScroll(page);
    await expectLayout([next, next.locator("[data-card=CR-1]")], ([section, card]) => {
      expect(card.x + card.width).toBeLessThanOrEqual(section.x + section.width);
    });
  }
  await page.emulateMedia({ colorScheme: "light" });
  await captureEvidence(page, { name: "02-next-phone", target: (current) => current.locator("main") });

  // Back from the Next tab: SH-1 returns to Backlog.
  await moveTo(page, next, "SH-1", "Backlog");
  await expectNext(page, ["CR-1"]);
});
