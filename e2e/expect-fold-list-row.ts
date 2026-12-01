// COCKPIT's folding list row (`FoldListRow`, src/shell/fold-list-row.tsx): the name and the eye link to the item's page,
// the short badges beside the name on its line, wrapping in the room right of it (under the name on a phone), the status and the eye in the right column (beside the summary at 1280 px, under
// it at 390 px, the eye a touch target there), and a click on the summary opens the details table in place.
import type { Locator, Page } from "@playwright/test";
import { expect } from "@softure-ai/testing/playwright";
import { TOUCH_TARGET_PX } from "./expect-touch-target.ts";
import { expectNoSidewaysScroll } from "./expect-layout.ts";

const WIDTHS = [
  { width: 1280, height: 900 },
  { width: 390, height: 844 },
] as const;

/** Half a pixel of rounding either way. */
const TOLERANCE = 1;

export async function expectFoldListRow(page: Page, row: Locator, { name, href }: { readonly name: string; readonly href: string }): Promise<void> {
  const original = page.viewportSize();
  const summary = row.locator("[data-slot=fold-row-summary]");
  const status = row.locator("[data-slot=fold-row-actions] > [data-slot=fold-row-status]");
  const eye = row.getByRole("link", { name: `Open ${name}`, exact: true });
  const nameLink = row.getByRole("link", { name, exact: true });
  const firstBadge = row.locator("[data-row-badges] > *").first();
  await expect(nameLink).toHaveAttribute("href", href);
  await expect(eye).toHaveAttribute("href", href);
  for (const size of WIDTHS) {
    await page.setViewportSize(size);
    await expect(async () => {
      const [summaryBox, statusBox, eyeBox, nameBox, badgeBox] = await Promise.all([
        summary.boundingBox(),
        status.boundingBox(),
        eye.boundingBox(),
        nameLink.boundingBox(),
        firstBadge.boundingBox(),
      ]);
      if (summaryBox === null || statusBox === null || eyeBox === null || nameBox === null || badgeBox === null) {
        throw new Error("The row's summary, name, badges, status or eye is not drawn");
      }
      if (size.width === 1280) {
        // The badges on the name's line, right of the name.
        expect(badgeBox.x).toBeGreaterThanOrEqual(nameBox.x + nameBox.width - TOLERANCE);
        expect(Math.abs(badgeBox.y + badgeBox.height / 2 - (nameBox.y + nameBox.height / 2))).toBeLessThanOrEqual(4);
        // Beside the summary, on the name's line, the eye after the status.
        expect(statusBox.x).toBeGreaterThanOrEqual(summaryBox.x + summaryBox.width - TOLERANCE);
        expect(Math.abs(statusBox.y - summaryBox.y)).toBeLessThanOrEqual(8);
        expect(eyeBox.x).toBeGreaterThanOrEqual(statusBox.x + statusBox.width - TOLERANCE);
      } else {
        expect(statusBox.y).toBeGreaterThanOrEqual(summaryBox.y + summaryBox.height - TOLERANCE);
        expect(eyeBox.height).toBeGreaterThanOrEqual(TOUCH_TARGET_PX);
        await expectNoSidewaysScroll(page);
      }
    }).toPass();
  }
  if (original !== null) {
    await page.setViewportSize(original);
  }
  // Closed, the table is hidden; a click on the badges (not a link) opens it in place, a second click folds it.
  const table = row.getByRole("table", { name: `Details of ${name}` });
  await expect(table).toBeHidden();
  await row.locator("[data-row-badges]").click();
  await expect(table).toBeVisible();
  await expect(page).toHaveURL(/\/projects$/);
  await row.locator("[data-row-badges]").click();
  await expect(table).toBeHidden();
}

/**
 * Opens the row so its details table is visible. A click before hydration, or a refresh that re-renders the row
 * closed, leaves it folded: the row is opened again until its table shows, never toggled shut by a second click.
 */
export async function openFoldListRow(row: Locator): Promise<Locator> {
  const table = row.locator("[data-slot=detail-table]");
  await expect(async () => {
    if (!(await table.isVisible())) {
      await row.locator("[data-row-badges]").click();
    }
    await expect(table).toBeVisible({ timeout: 5_000 });
  }).toPass();
  return table;
}
