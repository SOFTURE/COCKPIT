import type { Page } from "@playwright/test";

/** No bound of its own: how long the browser takes says how busy the machine is, so only the test's budget ends the wait. */
const NO_OWN_TIMEOUT = 0;

/**
 * Waits until React has taken over the loaded page. A page's `load` comes before that, and React may then still throw
 * away the server's HTML and build the page again: hydration that starts while the browser is parsing the streamed HTML
 * can fail on correct HTML (react/react#37321, React error #418). A click that lands in between hits a node that is
 * about to go and does nothing. A node's own fiber (`waitForHydration`) does not rule that out, since React marks nodes
 * before it gives up on them; Next.js adds its route announcer only once the page, rebuilt or not, is in place.
 */
export async function waitUntilInteractive(page: Page): Promise<void> {
  await page.waitForFunction(
    () => !("__next_f" in window) || document.querySelector("next-route-announcer") !== null,
    undefined,
    { timeout: NO_OWN_TIMEOUT },
  );
}

/** Makes `goto` and `reload` of the page return only once the page they loaded answers a click. */
export function settleNavigations(page: Page): void {
  const goto = page.goto.bind(page);
  const reload = page.reload.bind(page);
  page.goto = async (url, options) => {
    const response = await goto(url, options);
    await waitUntilInteractive(page);
    return response;
  };
  page.reload = async (options) => {
    const response = await reload(options);
    await waitUntilInteractive(page);
    return response;
  };
}
