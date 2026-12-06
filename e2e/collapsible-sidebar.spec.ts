import { authMessages } from "@softure-ai/auth";
import type { Locator, Page } from "@playwright/test";
import { submitLogin } from "@softure-ai/testing/playwright";
import { expect, shown, test } from "./test.ts";
import { captureEvidence } from "./capture-evidence.ts";
import { expectLayout, expectNoSidewaysScroll } from "./expect-layout.ts";
import { OWNER_EMAIL, OWNER_PASSWORD } from "./fixtures.ts";
import { waitForHydration } from "./wait-for-hydration.ts";

// The desktop menu folds to a rail of icons from the button at its header's end and unfolds the same way; the choice
// outlives a reload; folded, the Main entries keep their icons and name themselves in a tooltip, the project groups and
// the footer step aside. A phone keeps its sheet and has no fold button.

/** At most the theme's rail (`--sidebar-width-icon`, 3rem) plus its border. */
const RAIL_PX = 49;
/** At least the theme's expanded menu (`--sidebar-width`, 16rem) less its 1 px border. */
const EXPANDED_PX = 255;

async function signIn(page: Page) {
  await page.goto("/inbox");
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
  await expect(page.getByRole("heading", { name: "Inbox", level: 1 })).toBeVisible();
}

/** The sidebar column on a desktop (the theme keeps a hidden copy for the phone's sheet). */
function sidebar(page: Page): Locator {
  return shown(page.locator('[data-sidebar="sidebar"]:visible'));
}

function foldButton(page: Page, name: "Collapse menu" | "Expand menu"): Locator {
  return page.getByRole("button", { name, exact: true });
}

function inboxLink(page: Page): Locator {
  return page.getByRole("list", { name: "Main" }).getByRole("link", { name: "Inbox", exact: true });
}

async function expectSidebarWidth(page: Page, check: (width: number) => void) {
  await expectLayout([sidebar(page)] as const, ([box]) => check(box.width));
}

test("on a desktop the menu folds to a rail of icons, stays folded after a reload and unfolds again", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await signIn(page);
  const collapse = foldButton(page, "Collapse menu");
  await expect(collapse).toHaveAttribute("aria-expanded", "true");
  await expect(collapse).toHaveAttribute("aria-keyshortcuts", "Control+B Meta+B");
  await expectSidebarWidth(page, (width) => expect(width).toBeGreaterThanOrEqual(EXPANDED_PX));
  await captureEvidence(page, { name: "01-expanded", target: (current) => shown(current.locator("body")) });
  await page.setViewportSize({ width: 1280, height: 800 });
  await waitForHydration(collapse);
  await collapse.click();

  const expand = foldButton(page, "Expand menu");
  await expect(expand).toHaveAttribute("aria-expanded", "false");
  await expectSidebarWidth(page, (width) => expect(width).toBeLessThanOrEqual(RAIL_PX));
  await expect(inboxLink(page)).toBeVisible();
  await expect(sidebar(page).locator('[data-sidebar="footer"]')).toBeHidden();
  await expect(sidebar(page).locator('[data-sidebar="group-label"]:visible')).toHaveCount(0);
  await expectLayout([sidebar(page), page.getByRole("heading", { name: "Inbox", level: 1 })] as const, ([rail, heading]) => {
    expect(heading.x).toBeLessThan(rail.x + rail.width + 64);
  });
  await expectNoSidewaysScroll(page);

  await inboxLink(page).hover();
  await expect(page.getByRole("tooltip", { name: "Inbox" })).toBeVisible();
  await captureEvidence(page, { name: "02-folded", target: (current) => shown(current.locator("body")) });
  await page.setViewportSize({ width: 1280, height: 800 });

  await page.reload();
  await expect(foldButton(page, "Expand menu")).toBeVisible();
  await expectSidebarWidth(page, (width) => expect(width).toBeLessThanOrEqual(RAIL_PX));

  await waitForHydration(foldButton(page, "Expand menu"));
  await foldButton(page, "Expand menu").click();
  await expect(foldButton(page, "Collapse menu")).toBeVisible();
  await expectSidebarWidth(page, (width) => expect(width).toBeGreaterThanOrEqual(EXPANDED_PX));
  await expect(sidebar(page).getByRole("button", { name: "Log out" })).toBeVisible();
});

test("on a phone the menu keeps its sheet from the header and has no fold button", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  await page.getByRole("button", { name: "Toggle sidebar", exact: true }).click();
  await expect(inboxLink(page)).toBeVisible();
  await expect(foldButton(page, "Collapse menu")).toHaveCount(0);
  await expect(foldButton(page, "Expand menu")).toHaveCount(0);
});
