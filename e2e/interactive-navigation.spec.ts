import { authMessages } from "@softure-ai/auth";
import { submitLogin } from "@softure-ai/testing/playwright";
import { OWNER_EMAIL, OWNER_PASSWORD } from "./fixtures.ts";
import { expect, test } from "./test.ts";

const VISITS = 5;

// The suite's own guard: a spec clicks right after `goto` or `reload`, so both must return a page React has taken over.
test("a page is interactive as soon as goto or reload returns", async ({ page }) => {
  await page.goto("/settings");
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
  await expect(page).toHaveURL(/\/settings$/);
  const isInteractive = () => page.evaluate(() => document.querySelector("next-route-announcer") !== null);
  const answers: boolean[] = [];
  for (let visit = 0; visit < VISITS; visit += 1) {
    await page.goto("/inbox");
    answers.push(await isInteractive());
    await page.reload();
    answers.push(await isInteractive());
  }
  expect(answers).toEqual(Array.from({ length: VISITS * 2 }, () => true));
});
