import type { Page, Response, Route } from "@playwright/test";
import { authMessages } from "@softure-ai/auth";
import { findScriptsWithoutNonce, readCspNonce } from "@softure-ai/security/testing";
import { submitLogin } from "@softure-ai/testing/playwright";
import { watchCspViolations } from "./csp-violations.ts";
import { OWNER_EMAIL, OWNER_PASSWORD } from "./fixtures.ts";
import { expect, shown, test } from "./test.ts";
import { waitForHydration } from "./wait-for-hydration.ts";

// #312: every page answers with an enforced policy whose scripts run only with the request's nonce. Every spec also
// fails on a violation (e2e/test.ts); this one checks the policy itself and that the guard sees a blocked script.
const SCREENS = ["/inbox", "/projects", "/broadcast", "/settings", "/account/mcp"] as const;

// #335: the production edge (Cloudflare Web Analytics) adds its beacon to every HTML page without the nonce. The e2e
// runs without the edge, so these tests rewrite the login page's HTML the same way; the script URLs answer with a stub
// that marks the page, so no request leaves the test.
const BEACON_URL = "https://static.cloudflareinsights.com/beacon.min.js/v8c78df7c7c0f484497ecbca7046644da1771523124516";
const FOREIGN_SCRIPT_URL = "https://scripts.example.test/tracker.js";

/** Answers `scriptUrl` with a stub that marks the page, and adds a nonce-less tag for it before `</body>` of `/login`. */
async function injectEdgeScript(page: Page, scriptUrl: string, marker: string): Promise<void> {
  await page.route(scriptUrl, (route: Route) =>
    route.fulfill({ contentType: "application/javascript", body: `document.documentElement.dataset.${marker} = "ran";` }),
  );
  await page.route(
    (url) => url.pathname === "/login",
    async (route: Route) => {
      if (route.request().resourceType() !== "document") {
        await route.continue();
        return;
      }
      const response = await route.fetch();
      const tag = `<script defer src="${scriptUrl}" data-cf-beacon='{"token": "0123456789abcdef"}'></script>`;
      await route.fulfill({ response, body: (await response.text()).replace("</body>", `${tag}</body>`) });
    },
  );
}

async function expectNonceOnEveryScript(response: Response | null): Promise<string> {
  expect(response?.status()).toBe(200);
  const policy = (await response?.headerValue("content-security-policy")) ?? "";
  const nonce = readCspNonce(policy);
  expect(nonce, `a nonce in "${policy}"`).toBeTruthy();
  expect(policy).not.toMatch(/script-src[^;]*'unsafe-inline'/);
  expect(findScriptsWithoutNonce((await response?.text()) ?? "", nonce ?? "")).toEqual([]);
  return nonce ?? "";
}

async function signIn(page: Page): Promise<void> {
  await page.goto("/login");
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
  await expect(page).toHaveURL(/\/inbox$/);
}

test("the login page runs its scripts under a nonce and still works", async ({ page }) => {
  const nonce = await expectNonceOnEveryScript(await page.goto("/login"));
  await waitForHydration(shown(page.getByLabel(authMessages.en.fields.email)));
  const again = await expectNonceOnEveryScript(await page.goto("/login"));
  expect(again).not.toBe(nonce);
});

test("every main screen runs its scripts under a nonce and hydrates", async ({ page }) => {
  await signIn(page);
  for (const path of SCREENS) {
    await expectNonceOnEveryScript(await page.goto(path));
    await waitForHydration(shown(page.locator("main")).first());
  }
});

test("an inline handler without the nonce is blocked, and the guard reports it", async ({ browser, baseURL }) => {
  // A page of its own: the shared `page` would fail this test on its own violation.
  const context = await browser.newContext({ baseURL });
  const page = await context.newPage();
  const violations = await watchCspViolations(page);
  await page.goto("/login");
  await page.evaluate(() => {
    const button = document.createElement("button");
    button.setAttribute("onclick", "document.body.dataset.injected = 'ran'");
    document.body.append(button);
    button.click();
  });

  await expect.poll(() => violations).toContainEqual(expect.stringMatching(/^script-src-attr blocked inline on /));
  expect(await page.evaluate(() => document.body.dataset.injected)).toBeUndefined();
  await context.close();
});

test("the beacon the edge adds without the nonce runs, with no violation (#335)", async ({ page }) => {
  await injectEdgeScript(page, BEACON_URL, "beacon");
  const response = await page.goto("/login");
  expect(await response?.text()).toContain(`<script defer src="${BEACON_URL}"`);
  await waitForHydration(shown(page.getByLabel(authMessages.en.fields.email)));

  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.beacon)).toBe("ran");
  // The shared page's guard (e2e/test.ts) fails this test on any violation.
});

test("a script from another host added without the nonce is blocked, and the guard reports it", async ({ browser, baseURL }) => {
  // A page of its own: the shared `page` would fail this test on its own violation.
  const context = await browser.newContext({ baseURL });
  const page = await context.newPage();
  const violations = await watchCspViolations(page);
  await injectEdgeScript(page, FOREIGN_SCRIPT_URL, "foreign");
  await page.goto("/login");
  await waitForHydration(shown(page.getByLabel(authMessages.en.fields.email)));

  await expect.poll(() => violations).toContainEqual(expect.stringMatching(/^script-src-elem blocked https:\/\/scripts\.example\.test\/tracker\.js on /));
  expect(await page.evaluate(() => document.documentElement.dataset.foreign)).toBeUndefined();
  await context.close();
});
