// A row led by a roadmap item's ID (src/shell/item-id-columns.tsx): at 1280 and 390 px every line under the title
// starts where the title's text starts, and the ID tag stays left of that edge, so nothing sits under the ID.
import type { Locator, Page } from "@playwright/test";
import { expect } from "@softure-ai/testing/playwright";

const WIDTHS = [
  { width: 1280, height: 900 },
  { width: 390, height: 844 },
] as const;

/** Half a pixel of rounding either way. */
const TOLERANCE = 1;

export async function expectLinesUnderTitle(page: Page, row: Locator, { lines }: { readonly lines: number }): Promise<void> {
  const original = page.viewportSize();
  const title = row.locator("[data-id-columns-title]");
  const id = row.locator("[data-id-columns-id] [data-item-id]");
  const body = row.locator("[data-id-columns-body] > *");
  await expect(body).toHaveCount(lines);
  for (const size of WIDTHS) {
    await page.setViewportSize(size);
    // A bounding box is read once and does not wait, so the boxes are read again until the row has its layout.
    await expect(async () => {
      const [titleBox, idBox, lineBoxes] = await Promise.all([title.boundingBox(), id.boundingBox(), body.evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().x))]);
      if (titleBox === null || idBox === null) {
        throw new Error("The item row's ID or title is not drawn");
      }
      expect(idBox.x + idBox.width, `the ID tag ends left of the title at ${String(size.width)} px`).toBeLessThanOrEqual(titleBox.x + TOLERANCE);
      for (const x of lineBoxes) {
        expect(Math.abs(x - titleBox.x), `a line under the title starts at the title's x at ${String(size.width)} px`).toBeLessThanOrEqual(TOLERANCE);
      }
    }).toPass();
  }
  if (original !== null) {
    await page.setViewportSize(original);
  }
}
