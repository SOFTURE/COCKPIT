import type { Page } from "@playwright/test";
import { expect } from "./test.ts";

/** No bound of its own: how long the server takes says how busy the machine is, so only the test's budget ends the wait. */
const NO_OWN_TIMEOUT = 0;
/**
 * Sidebar links do not prefetch (no-prefetch.spec), and in Next 16 a navigation to a page the browser has not seen
 * takes two round trips: the page's answer, then the rest of its data. A refresh queued meanwhile merges into the
 * second trip. A chain of refreshes that keeps replacing the navigation sends more, and that count is what fails.
 */
const MOST_REQUESTS_FOR_ONE_NAVIGATION = 3;

export interface SidebarTarget {
  /** The link's text in the Main list. */
  readonly link: string;
  /** The address the click opens, without the origin. */
  readonly path: string;
  /** The opened page's level-1 heading. */
  readonly heading: string;
}

/** Opens a screen from the sidebar and waits until it shows, as one navigation of two server answers. */
export async function openFromSidebar(page: Page, { link, path, heading }: SidebarTarget): Promise<void> {
  let requests = 0;
  const countRequest = (request: { url(): string; headers(): Record<string, string> }) => {
    const headers = request.headers();
    const isPrefetch = headers["next-router-prefetch"] !== undefined || headers["next-router-segment-prefetch"] !== undefined;
    if (new URL(request.url()).pathname === path && headers["rsc"] === "1" && !isPrefetch) {
      requests += 1;
    }
  };
  page.on("request", countRequest);
  try {
    await page.getByRole("list", { name: "Main" }).getByRole("link", { name: link, exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === path, { timeout: NO_OWN_TIMEOUT });
    await expect(page.getByRole("heading", { name: heading, level: 1 })).toBeVisible({ timeout: NO_OWN_TIMEOUT });
  } finally {
    page.off("request", countRequest);
  }
  expect(requests).toBeLessThanOrEqual(MOST_REQUESTS_FOR_ONE_NAVIGATION);
}
