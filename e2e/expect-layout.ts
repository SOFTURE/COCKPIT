import type { Locator, Page } from "@playwright/test";
import { expect } from "@softure-ai/testing/playwright";
import { type Box, readBoxesTogether } from "./read-boxes-together.ts";

type BoxesOf<T extends readonly Locator[]> = { readonly [K in keyof T]: Box };

/**
 * Checks where elements sit as a web-first assertion. A bounding box is read once and does not wait: right after a
 * navigation, a hydration, a viewport change or the header's refresh under the CI's load, the page can still be laid
 * out from the step before, or not at all. The boxes are read together, in one frame, and read again until `check`
 * passes; an element with no box yet (zero width and height) counts as not laid out.
 */
export async function expectLayout<const T extends readonly Locator[]>(locators: T, check: (boxes: BoxesOf<T>) => void): Promise<void> {
  await expect(async () => {
    const boxes = await readBoxesTogether(locators);
    const missing = boxes.findIndex((box) => box.width === 0 && box.height === 0);
    if (missing !== -1) {
      throw new Error(`The element at index ${String(missing)} has no layout yet`);
    }
    check(boxes as unknown as BoxesOf<T>);
  }).toPass();
}

/** Polls until the page does not scroll sideways: a layout read once can come from the render before the last one. */
export async function expectNoSidewaysScroll(page: Page): Promise<void> {
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), { message: "The page scrolls sideways" })
    .toBeLessThanOrEqual(0);
}
