import { authMessages } from "@softure-ai/auth";
import type { Page } from "@playwright/test";
import { submitLogin } from "@softure-ai/testing/playwright";
import { expect, shown, test } from "./test.ts";
import { expectFieldHelp } from "./field-help.ts";
import { waitForHydration } from "./wait-for-hydration.ts";
import { waitForRepositoryList } from "./submit-repository.ts";
import { OWNER_EMAIL, OWNER_PASSWORD } from "./fixtures.ts";
import { expectLayout, expectNoSidewaysScroll } from "./expect-layout.ts";

// The Settings screen as grouped cards: each section a region with its heading and its actions as buttons.
async function openSettings(page: Page) {
  await page.goto("/settings");
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
  await expect(page.getByRole("heading", { name: "Settings", level: 1 })).toBeVisible();
}

test("every section is a card with its own actions", async ({ page }) => {
  await openSettings(page);
  const repositories = page.getByRole("region", { name: "Watched repositories" });
  await expect(repositories.getByRole("link", { name: "Scan status" })).toBeVisible();
  await expect(repositories.getByRole("combobox", { name: "Repository", exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Team" }).getByRole("link", { name: "Manage the team" })).toBeVisible();
  const account = page.getByRole("region", { name: "Account" });
  await expect(account.getByRole("link", { name: "Change password" })).toHaveAttribute("href", "/account/password");
  await expect(account.getByRole("link", { name: "Manage tokens" })).toHaveAttribute("href", "/account/mcp");
  await expect(account.getByRole("button", { name: "Log out" })).toBeVisible();
});

test("each setting explains itself in a \"?\" beside its title", async ({ page }) => {
  await openSettings(page);
  const account = page.getByRole("region", { name: "Account" });
  const settings = [
    { title: "Password", text: "The password you sign in with." },
    { title: "Assistant access (MCP)", text: "Tokens that let an assistant or the terminal read COCKPIT." },
    { title: "Session", text: "Sign out of COCKPIT on this device." },
  ];
  for (const { title, text } of settings) {
    const row = account.getByRole("listitem").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
    // The hint is no longer a visible line under the title.
    await expect(row.locator("p")).toHaveCount(0);
    await expectFieldHelp(page, { button: row.getByRole("button", { name: `Help: ${title}` }), text, describes: row });
  }
});

test("a click on the \"?\" keeps the hint open when hover opened it during the press", async ({ page }) => {
  await openSettings(page);
  const button = page.getByRole("region", { name: "Account" }).getByRole("button", { name: "Help: Session" });
  await waitForHydration(button);
  // The Repository card shows a loading hint until the token's list arrives; the hint's going moves every card below it,
  // so the press is aimed only once the list is in and the layout is final.
  await waitForRepositoryList(page);
  await button.scrollIntoViewIfNeeded();
  // eslint-disable-next-line no-restricted-syntax -- the layout is final here (above), and the gesture needs one aim point
  const box = await button.boundingBox();
  if (box === null) throw new Error("The \"Help: Session\" button has no box.");
  const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  // Press the button, slip off it and back while pressed: hover opens the hint between the press and the click.
  await page.mouse.move(center.x, center.y);
  await page.mouse.down();
  await page.mouse.move(center.x, center.y + box.height * 3);
  await page.mouse.move(center.x, center.y);
  await page.mouse.move(center.x + 1, center.y);
  await expect(page.getByRole("tooltip")).toHaveText("Sign out of COCKPIT on this device.");
  await page.mouse.up();
  await expect(page.getByRole("tooltip")).toHaveText("Sign out of COCKPIT on this device.");
});

test("the account actions line up in one column on a desktop", async ({ page }) => {
  await openSettings(page);
  const account = page.getByRole("region", { name: "Account" });
  await expectLayout(
    [account.getByRole("link", { name: "Change password" }), account.getByRole("link", { name: "Manage tokens" }), account.getByRole("button", { name: "Log out" })],
    (boxes) => {
      expect(new Set(boxes.map((box) => box.height)).size).toBe(1);
      expect(new Set(boxes.map((box) => Math.round(box.x + box.width))).size).toBe(1);
    },
  );
});

test("log out signs the owner out", async ({ page }) => {
  await openSettings(page);
  await page.getByRole("region", { name: "Account" }).getByRole("button", { name: "Log out" }).click();
  // The logout is a server action that clears the session and redirects to the sign-in page. A navigation started
  // before it lands cancels it and still carries the session (master CI on PR #255, run of 2026-12-02 19:28Z).
  await expect(page).toHaveURL(/\/login(\?|$)/u, { timeout: 15_000 });
  await page.goto("/settings");
  await expect(shown(page.getByLabel("Email"))).toBeVisible();
});

test.describe("on a 390 px phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the cards fit the screen without a horizontal scroll", async ({ page }) => {
    await openSettings(page);
    await expect(page.getByRole("region", { name: "Account" })).toBeVisible();
    await expectNoSidewaysScroll(page);
  });
});
