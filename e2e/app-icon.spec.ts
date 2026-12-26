import type { Page } from "@playwright/test";
import { expect, shown, test } from "./test.ts";

// Without a session: the login page and a fresh bookmark must show the icon too.
test("the login page links the tab and home screen icons, and both load without a session", async ({ page, request }) => {
  await page.goto("/login");
  const iconHref = await shown(page.locator('head link[rel="icon"]')).first().getAttribute("href");
  const appleIconHref = await shown(page.locator('head link[rel="apple-touch-icon"]')).first().getAttribute("href");
  expect(iconHref).toMatch(/^\/icon\b/);
  expect(appleIconHref).toMatch(/^\/apple-icon\b/);

  for (const href of [iconHref, appleIconHref]) {
    const response = await request.get(href ?? "", { maxRedirects: 0 });
    expect(response.status(), href ?? "").toBe(200);
    expect(response.headers()["content-type"], href ?? "").toBe("image/png");
  }
});

/** The two colours that cover most of an image, the ground first, as the browser decodes them. */
async function readMainColours(page: Page, path: string): Promise<string[]> {
  return page.evaluate(async (source) => {
    const image = await createImageBitmap(await (await fetch(source)).blob());
    const context = new OffscreenCanvas(image.width, image.height).getContext("2d");
    if (context === null) throw new Error("readMainColours: no 2d canvas");
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, image.width, image.height);
    const counts = new Map<string, number>();
    for (let index = 0; index < data.length; index += 4) {
      if (data[index + 3] !== 255) continue;
      const colour = `#${[...data.slice(index, index + 3)].map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
      counts.set(colour, (counts.get(colour) ?? 0) + 1);
    }
    return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([colour]) => colour);
  }, path);
}

test("the tab icon is a white gauge on orange, the home screen icon an orange gauge on a dark ground", async ({ page }) => {
  await page.goto("/login");
  expect(await readMainColours(page, "/icon")).toEqual(["#cb4c0a", "#ffffff"]);
  expect(await readMainColours(page, "/apple-icon")).toEqual(["#191919", "#fb923c"]);
});
