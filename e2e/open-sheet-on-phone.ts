import type { Locator, Page } from "@playwright/test";
import { expect, shown } from "./test.ts";
import { waitForHydration } from "./wait-for-hydration.ts";

/** Below the theme's `md` breakpoint the sidebar is a sheet opened from the header. */
export const MOBILE_BREAKPOINT_PX = 768;

function phoneSheet(page: Page): Locator {
  return shown(page.locator('[data-mobile="true"][data-sidebar="sidebar"]'));
}

/** Opens the menu's sheet on a phone and waits until it is in place; on a desktop the menu is on screen already. */
export async function openSheetOnPhone(page: Page): Promise<void> {
  if ((page.viewportSize()?.width ?? MOBILE_BREAKPOINT_PX) >= MOBILE_BREAKPOINT_PX) {
    return;
  }
  const toggle = page.getByRole("button", { name: "Toggle sidebar", exact: true });
  await waitForHydration(toggle);
  await toggle.click();
  const sheet = phoneSheet(page);
  await expect(sheet).toBeVisible();
  // The sheet slides in from the left edge; it is in place once its left edge reaches the screen's.
  await expect.poll(async () => Math.round((await sheet.boundingBox())?.x ?? -1)).toBe(0);
}

/**
 * Waits until the sheet has left the page. A link pressed in it closes it, and its links stay on the page while it
 * slides out, so a check of the menu right after a press must wait for this and open the menu again.
 */
export async function expectSheetClosed(page: Page): Promise<void> {
  await expect(phoneSheet(page)).toHaveCount(0);
}
