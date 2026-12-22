import type { Page } from "@playwright/test";
import { authMessages } from "@softure-ai/auth";
import { submitLogin } from "@softure-ai/testing/playwright";
import { inboxEntryRows } from "./entry-rows.ts";
import { expectNoSidewaysScroll } from "./expect-layout.ts";
import { FAKE_FORGE_PORT, OWNER_EMAIL, OWNER_PASSWORD } from "./fixtures.ts";
import { closeEntry, openEntry, sendAnswer } from "./open-entry.ts";
import { scanUntilSettled } from "./scan-until-settled.ts";
import { submitRepository } from "./submit-repository.ts";
import { expect, shown, test } from "./test.ts";

// #370: waiting for a release is a project's status, and a step several items share is one entry. Watches a repository
// no other spec uses.
test.describe.configure({ mode: "serial" });

const PROJECT = "example-org/release-status-app";

async function signIn(page: Page, path: string) {
  await page.goto(path);
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
}

test("merged work waiting for a release shows on the project, not in the inbox", async ({ page }) => {
  await signIn(page, "/settings");
  await submitRepository(page, PROJECT);
  await expect(page.getByRole("status").first()).toContainText(`${PROJECT} is now watched.`);
  await scanUntilSettled(page, [PROJECT]);

  await page.goto(`/inbox?project=${PROJECT}`);
  // The release entry and the step for after that release are not listed; the shared step is one entry with its items.
  await expect(inboxEntryRows(page)).toHaveCount(1);
  await expect(inboxEntryRows(page)).toContainText("RS-3, RS-4, RS-5 · Confirm the connector's address");

  await page.goto("/projects");
  const note = shown(page.locator(`[data-project="${PROJECT}"] [data-awaiting-release]`));
  await expect(note).toBeVisible();
  await expect(note).toHaveText(/^2 changes wait for a release for \d+ days$/);
  await page.goto(`/projects/${PROJECT}`);
  await expect(shown(page.locator("[data-awaiting-release]"))).toHaveText(/^2 changes wait for a release for \d+ days$/);
  await page.setViewportSize({ width: 390, height: 844 });
  await expectNoSidewaysScroll(page);
});

test("one answer settles the step for every item in one issue", async ({ page, request }) => {
  await signIn(page, `/inbox?project=${PROJECT}`);
  const row = inboxEntryRows(page);
  const dialog = await openEntry(row);
  await expect(dialog).toContainText("The same step stands in 3 entries of the project; your answer settles them all.");
  await dialog.getByRole("group", { name: "Your answer" }).getByRole("button", { name: "Done" }).click();
  await sendAnswer(dialog);
  await expect(dialog.getByRole("link", { name: "Done · issue #1" })).toBeVisible();
  await closeEntry(dialog);
  await page.reload();
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("RS-3, RS-4, RS-5");
  await expect(row).toContainText("Sent");

  const issues = (await (await request.get(`http://127.0.0.1:${String(FAKE_FORGE_PORT)}/__issues/${PROJECT}`)).json()) as { body: string }[];
  expect(issues).toHaveLength(1);
  for (const item of ["rs-3", "rs-4", "rs-5"]) {
    expect(issues[0]?.body).toContain(`<!-- cockpit: {"entry":"oq-release-${item}","answer":"yes"} -->`);
  }
});
