// An owner entry's answer lives in its details dialog (readable inbox): click the row's title, which opens the dialog
// on every row, answered or not, and return the dialog.
import type { Locator } from "@playwright/test";
import { expect } from "@softure-ai/testing/playwright";

export async function openEntry(row: Locator): Promise<Locator> {
  await row.locator("[data-entry-title]").click();
  const dialog = row.page().getByRole("dialog");
  await expect(dialog).toBeVisible();
  // The dialog zooms in: measure its controls only once its opening animation has ended.
  await dialog.evaluate((element) => Promise.all(element.getAnimations({ subtree: true }).map((animation) => animation.finished)));
  return dialog;
}

/**
 * Presses the dialog's send button and waits until its server action has answered. The answer creates the issue and
 * streams the page's new render, which under parallel workers takes longer than an assertion's 5 s: the caller's check
 * of the result starts once the answer is in.
 */
export async function sendAnswer(dialog: Locator, name: string | RegExp = "Send answer"): Promise<void> {
  const answered = dialog
    .page()
    .waitForResponse((response) => response.request().method() === "POST" && response.request().headers()["next-action"] !== undefined);
  await dialog.getByRole("button", { name }).click();
  await (await answered).finished();
}

/**
 * Closes the open details dialog, so the rows behind it can be read again. A press of Escape that lands while the
 * page re-renders the dialog (the answer's render, the header's refresh) is lost, so Escape is pressed until it closes.
 */
export async function closeEntry(dialog: Locator): Promise<void> {
  await expect(async () => {
    await dialog.page().keyboard.press("Escape");
    await expect(dialog).toBeHidden({ timeout: 2_000 });
  }).toPass();
}
