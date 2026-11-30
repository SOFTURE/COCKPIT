import type { Locator } from "@playwright/test";

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/**
 * Reads the boxes of several elements in one frame. Awaiting `boundingBox()` once per element reads each in its own
 * round trip, and a scroll or a re-render between two reads (the router restoring the scroll after hydration, a
 * refresh under the CI's load) compares boxes from two different layouts.
 */
export async function readBoxesTogether(locators: readonly Locator[]): Promise<Box[]> {
  const [first] = locators;
  if (first === undefined) return [];
  const handles = await Promise.all(locators.map((locator) => locator.elementHandle()));
  try {
    return await first.page().evaluate((elements) =>
      elements.map((element) => {
        const { x, y, width, height } = (element as Element).getBoundingClientRect();
        return { x, y, width, height };
      }),
    handles);
  } finally {
    await Promise.all(handles.map((handle) => handle?.dispose()));
  }
}
