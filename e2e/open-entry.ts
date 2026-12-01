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

/** Closes the open details dialog, so the rows behind it can be read again. */
export async function closeEntry(dialog: Locator): Promise<void> {
  await dialog.page().keyboard.press("Escape");
  await expect(dialog).toBeHidden();
}
