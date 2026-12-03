import type { Locator } from "@playwright/test";
import { expect } from "./test.ts";

/**
 * Presses a confirmation dialog's button and waits until the dialog has closed. Both confirmations (theme-notion's
 * RowActionsMenu and ConfirmDeleteButton) stay open, showing their pending label, until the action settled, and a
 * failed action keeps them open. While a modal dialog is open the rest of the page is hidden from role locators, so
 * "the row is gone" reads true before the action ran, and leaving the page then can abort it (#270).
 */
export async function confirmAndWait(dialog: Locator, button: string) {
  await dialog.getByRole("button", { name: button, exact: true }).click();
  await expect(dialog).toHaveCount(0);
}
