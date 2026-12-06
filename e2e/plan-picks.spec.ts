import { authMessages } from "@softure-ai/auth";
import type { Locator, Page } from "@playwright/test";
import { submitLogin } from "@softure-ai/testing/playwright";
import { expect, shown, test } from "./test.ts";
import { captureEvidence } from "./capture-evidence.ts";
import { expectLayout, expectNoSidewaysScroll } from "./expect-layout.ts";
import { expectTouchTarget } from "./expect-touch-target.ts";
import { OWNER_EMAIL, OWNER_PASSWORD, PICK_REPOSITORIES } from "./fixtures.ts";
import { boardColumn, boardRoot, columnCount, expectCardIds, openSection, roadmapSection } from "./plan-board.ts";
import { CHECKED_AT, scanUntilSettled } from "./scan-until-settled.ts";
import { submitGroup } from "./submit-group.ts";
import { submitRepository } from "./submit-repository.ts";
import { waitForHydration } from "./wait-for-hydration.ts";

// The Board's picks (PL-2, BD-1): the owner moves items of two projects from Backlog to Next with the "Move to…" menu,
// orders Next with the keyboard, finds the same order after a reload, and moves one back; on a phone the menu works
// from the tabs; with the keyboard a card goes from Backlog to Next and the announcement names Next; a mouse drags a
// Backlog card into the second place of Next, kept after a reload, and a drop on Sent changes nothing; a whole Backlog
// roadmap (a card with its own handle) is dragged into the first place of Next by the mouse and into Next by the
// keyboard, all its items landing there, and Sent refuses it. The board is
// shared by every spec, so this one watches its own projects (crate-works) in a group of their own and filters the
// board by it.
test.describe.configure({ mode: "serial" });

const GROUP = "Crate desk";
const [CRATE_APP, CRATE_WEB] = PICK_REPOSITORIES;
type ColumnName = "Backlog" | "Next" | "Sent";
let groupAddress = "";

async function signIn(page: Page, path: string) {
  await page.goto(path);
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
}

function column(page: Page, name: ColumnName): Locator {
  return boardColumn(page, name);
}

function roadmapGroup(page: Page, project: string, slug: string): Locator {
  return roadmapSection(column(page, "Backlog"), project, slug);
}

/** The card IDs shown in Next, in order; the board re-renders after each move, so the read is polled. */
async function expectNext(page: Page, ids: readonly string[]) {
  const next = column(page, "Next");
  await expect(columnCount(next)).toHaveText(String(ids.length));
  await expectCardIds(next, ids);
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

/**
 * Moves a card with the keyboard: Space on its handle lifts it, the arrow moves it, Space drops it. The board starts
 * listening for the arrows a moment after the lift, so an arrow too early is pressed again until the screen reader's
 * announcement says the card landed; each key waits for the board to answer (lifted, moved, dropped).
 */
async function moveWithKeyboard(page: Page, handle: Locator, key: "ArrowUp" | "ArrowRight", announcement: string) {
  const board = boardRoot(page);
  await waitForHydration(handle);
  await handle.focus();
  await page.keyboard.press("Space");
  await expect(board).toHaveAttribute("data-sorting", "");
  const moved = shown(page.getByText(announcement, { exact: true }));
  await expect(async () => {
    if ((await moved.count()) === 0) {
      await page.keyboard.press(key);
    }
    await expect(moved).toBeAttached({ timeout: 1_000 });
  }).toPass();
  await page.keyboard.press("Space");
  await expect(board).not.toHaveAttribute("data-sorting");
}

/** The centre of an element on the page, read where the mouse is aimed (the drag needs a point, not an assertion). */
async function readCentre(locator: Locator): Promise<Point> {
  const box = await locator.boundingBox();
  if (box === null) {
    throw new Error("readCentre: the element has no box");
  }
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** The top edge of an element on the page, to aim the mouse at it. */
async function readTop(locator: Locator): Promise<number> {
  const box = await locator.boundingBox();
  if (box === null) {
    throw new Error("readTop: the element has no box");
  }
  return box.y;
}

interface Point {
  readonly x: number;
  readonly y: number;
}

/**
 * Lifts a card by its handle with the mouse (the handle lifts after 4 px) and moves the pointer along points read from
 * the page as it is during the drag; the pointer steps through each, so the board sees every move. The board keeps the
 * last card the pointer passed as the target, so the path decides where a drop lands. Ends with the button held.
 */
async function liftAndMove(page: Page, handle: Locator, getPath: (start: Point) => Promise<readonly Point[]>) {
  await waitForHydration(handle);
  const start = await readCentre(handle);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 8, start.y + 8, { steps: 4 });
  await expect(boardRoot(page)).toHaveAttribute("data-sorting", "");
  for (const point of await getPath(start)) {
    await page.mouse.move(point.x, point.y, { steps: 12 });
  }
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
  await expect(columnCount(column(page, "Backlog"))).toHaveText("4");
  await expectNext(page, []);

  // Backlog → Next with the menu: one item of each project; each lands last.
  const crateApp = roadmapGroup(page, CRATE_APP, "crate-v2");
  await openSection(crateApp);
  await moveTo(page, crateApp, "CR-2", "Next");
  await expectNext(page, ["CR-2"]);
  const crateWeb = roadmapGroup(page, CRATE_WEB, "shop-v2");
  await openSection(crateWeb);
  await moveTo(page, crateWeb, "SH-1", "Next");
  await expectNext(page, ["CR-2", "SH-1"]);
  await expect(columnCount(column(page, "Backlog"))).toHaveText("2");
  await expect(column(page, "Backlog").locator("[data-card=CR-2], [data-card=SH-1]")).toHaveCount(0);

  // Each card in Next names its project and roadmap; the card it is in is off in its menu.
  const next = column(page, "Next");
  await expect(next.locator("[data-card=CR-2] [data-card-group]")).toHaveText("crate-app · Crate v2");
  await expect(next.locator("[data-card=SH-1] [data-card-group]")).toHaveText("crate-web · Shop v2");

  // The keyboard: pick SH-1 up by its handle, move it up, drop it.
  await moveWithKeyboard(page, next.getByRole("button", { name: "Drag SH-1" }), "ArrowUp", "SH-1 moved to Next, position 1 of 2.");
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
      [next, next.getByRole("button", { name: "Drag CR-2" }), next.getByRole("button", { name: "Open CR-2" }), next.getByRole("button", { name: "Move CR-2 to…" })] as const,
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
  await captureEvidence(page, { name: "01-next-ordered", target: (current) => shown(current.locator("main")) });

  // Next → Backlog: CR-2 goes back under its roadmap.
  await moveTo(page, next, "CR-2", "Backlog");
  await expectNext(page, ["SH-1"]);
  await openSection(crateApp);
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
  await expectTouchTarget(next.getByRole("button", { name: "Drag SH-1" }));
  await expectNoSidewaysScroll(page);

  // From Backlog's tab, CR-1 goes to Next; Next's tab shows it after SH-1.
  await tabs.getByRole("link", { name: /^Backlog/ }).click();
  await expect(page).toHaveURL(/[?&]column=backlog/);
  const crateApp = roadmapGroup(page, CRATE_APP, "crate-v2");
  await openSection(crateApp);
  await expectTouchTarget(crateApp.getByRole("button", { name: "Move CR-1 to…" }));
  await moveTo(page, crateApp, "CR-1", "Next");
  await expect(columnCount(column(page, "Backlog"))).toHaveText("2");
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
  await captureEvidence(page, { name: "02-next-phone", target: (current) => shown(current.locator("main")) });

  // Back from the Next tab: SH-1 returns to Backlog.
  await moveTo(page, next, "SH-1", "Backlog");
  await expectNext(page, ["CR-1"]);
});

test("the keyboard moves a card from Backlog to Next, a mouse drags one into a place, and Sent takes no drop", async ({ page }) => {
  test.skip(groupAddress === "", "the first test sets up the group and the picks");
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, `/plan${groupAddress}`);
  // Next holds CR-1 from the phone test; Backlog CR-2, SH-1 and SH-2.
  await expectNext(page, ["CR-1"]);
  const next = column(page, "Next");

  // The keyboard: SH-1 goes right into Next; the announcement names the column it lands in.
  const crateWeb = roadmapGroup(page, CRATE_WEB, "shop-v2");
  await openSection(crateWeb);
  await moveWithKeyboard(page, crateWeb.getByRole("button", { name: "Drag SH-1" }), "ArrowRight", "SH-1 moved to Next, position 1 of 2.");
  await expectNext(page, ["SH-1", "CR-1"]);

  // The mouse: CR-2 is dragged onto the top of the second card in Next and lands in the second place.
  const crateApp = roadmapGroup(page, CRATE_APP, "crate-v2");
  await openSection(crateApp);
  const nextCards = next.locator('[data-slot="board-card"]');
  await liftAndMove(page, crateApp.getByRole("button", { name: "Drag CR-2" }), async () => {
    const centre = await readCentre(nextCards.nth(1));
    const top = await readTop(nextCards.nth(1));
    return [{ x: centre.x, y: top + 6 }];
  });
  // The board shows where the card would land before the drop: the lifted card's slot, second in Next.
  await expect(async () => {
    expect(await nextCards.evaluateAll((elements) => elements.map((element) => element.hasAttribute("data-dragging")))).toEqual([false, true, false]);
  }).toPass();
  await page.mouse.up();
  await expectNext(page, ["SH-1", "CR-2", "CR-1"]);
  await expect(async () => {
    await page.reload();
    await expectNext(page, ["SH-1", "CR-2", "CR-1"]);
  }).toPass();

  // Sent follows the projects: while a card is lifted it refuses it, and a drop on it changes nothing. The pointer
  // leaves Next sideways along CR-1's own row, so it passes no other card on its way to Sent.
  const sent = column(page, "Sent");
  await liftAndMove(page, next.getByRole("button", { name: "Drag CR-1" }), async (start) => {
    const centre = await readCentre(sent);
    return [{ x: centre.x, y: start.y }, centre];
  });
  await expect(sent).toHaveAttribute("data-refusing", "");
  await expect(column(page, "Backlog")).not.toHaveAttribute("data-refusing");
  await page.mouse.up();
  await expect(boardRoot(page)).not.toHaveAttribute("data-sorting");
  await expect(sent).not.toHaveAttribute("data-refusing");
  await expect(columnCount(sent)).toHaveText("0");
  await expectNext(page, ["SH-1", "CR-2", "CR-1"]);
  await expect(async () => {
    await page.reload();
    await expectNext(page, ["SH-1", "CR-2", "CR-1"]);
  }).toPass();
  await captureEvidence(page, { name: "03-next-dragged", target: (current) => shown(current.locator("main")) });
});

test("a whole Backlog roadmap is dragged into a place in Next, by the mouse and by the keyboard, and Sent refuses it", async ({ page }) => {
  test.skip(groupAddress === "", "the first test sets up the group and the picks");
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, `/plan${groupAddress}`);
  // Next holds SH-1, CR-2, CR-1 from the drag test; CR-1 and CR-2 go back, so Backlog holds the whole of crate-v2.
  await expectNext(page, ["SH-1", "CR-2", "CR-1"]);
  const next = column(page, "Next");
  await moveTo(page, next, "CR-2", "Backlog");
  await expectNext(page, ["SH-1", "CR-1"]);
  await moveTo(page, next, "CR-1", "Backlog");
  await expectNext(page, ["SH-1"]);

  // Every roadmap is a card, with a handle that lifts it whole.
  const crateApp = roadmapGroup(page, CRATE_APP, "crate-v2");
  await expect(crateApp).toHaveAttribute("data-variant", "card");
  const crateHandle = crateApp.getByRole("button", { name: "Drag the whole roadmap crate-app · Crate v2" });

  // Sent refuses a roadmap: while it is lifted over Sent the column fades, and the drop changes nothing.
  const sent = column(page, "Sent");
  await liftAndMove(page, crateHandle, async () => [await readCentre(sent)]);
  await expect(sent).toHaveAttribute("data-refusing", "");
  await page.mouse.up();
  await expect(boardRoot(page)).not.toHaveAttribute("data-sorting");
  await expectNext(page, ["SH-1"]);
  await expect(columnCount(sent)).toHaveText("0");

  // The mouse: crate-v2 is dragged onto the top of SH-1 and both its items land first in Next, in the roadmap's order.
  const firstInNext = next.locator('[data-slot="board-card"]').first();
  await liftAndMove(page, crateHandle, async () => {
    const centre = await readCentre(firstInNext);
    return [{ x: centre.x, y: (await readTop(firstInNext)) + 4 }];
  });
  await expect(shown(next.locator('[data-slot="board-section-slot"]'))).toHaveCount(1);
  await page.mouse.up();
  await expectNext(page, ["CR-1", "CR-2", "SH-1"]);
  await expect(roadmapGroup(page, CRATE_APP, "crate-v2")).toHaveCount(0);
  await expect(async () => {
    await page.reload();
    await expectNext(page, ["CR-1", "CR-2", "SH-1"]);
  }).toPass();

  // The keyboard: shop-v2 (only SH-2 left in Backlog) is picked up by its handle, moved right into Next, dropped.
  const shopHandle = roadmapGroup(page, CRATE_WEB, "shop-v2").getByRole("button", { name: "Drag the whole roadmap crate-web · Shop v2" });
  await waitForHydration(shopHandle);
  await shopHandle.focus();
  await page.keyboard.press("Space");
  await expect(boardRoot(page)).toHaveAttribute("data-sorting", "");
  const moved = shown(page.getByText(/^Roadmap crate-web · Shop v2 moved to Next/));
  await expect(async () => {
    if ((await moved.count()) === 0) {
      await page.keyboard.press("ArrowRight");
    }
    await expect(moved).toBeAttached({ timeout: 1_000 });
  }).toPass();
  await page.keyboard.press("Space");
  await expect(boardRoot(page)).not.toHaveAttribute("data-sorting");
  await expect(columnCount(next)).toHaveText("4");
  await expect(columnCount(column(page, "Backlog"))).toHaveText("0");
  await expect(async () => {
    await page.reload();
    await expect(columnCount(column(page, "Next"))).toHaveText("4");
    await expect(next.locator("[data-card=SH-2]")).toHaveCount(1);
  }).toPass();
  await captureEvidence(page, { name: "04-roadmap-dragged", target: (current) => shown(current.locator("main")) });
});
