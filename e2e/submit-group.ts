import type { Page } from "@playwright/test";
import { expect } from "./test.ts";
import { sendFormAction } from "./send-form-action.ts";
import { waitForHydration } from "./wait-for-hydration.ts";

/**
 * Adds a project group on Settings as a person does: types its name and, when given, the owner whose new projects it
 * takes, presses Add and waits until the action has answered. Asserts nothing about the outcome.
 */
export async function submitGroup(page: Page, name: string, owner?: string): Promise<void> {
  const form = page.getByRole("region", { name: "Project groups" }).getByRole("form", { name: "Project groups" });
  const nameField = form.getByRole("textbox", { name: "Name", exact: true });
  const ownerField = form.getByRole("textbox", { name: "New projects from", exact: true });
  await waitForHydration(nameField);
  await sendFormAction(page, {
    fill: async () => {
      for (const [field, value] of [[nameField, name], ...(owner === undefined ? [] : [[ownerField, owner] as const])] as const) {
        // eslint-disable-next-line no-restricted-syntax -- sendFormAction retries fill until the press sends the action
        if ((await field.inputValue()) !== value) {
          await field.fill(value);
        }
        await expect(field).toHaveValue(value);
      }
    },
    press: () => form.getByRole("button", { name: "Add" }).click(),
  });
}
