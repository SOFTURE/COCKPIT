import type { Page } from "@playwright/test";
import { expect, shown } from "./test.ts";
import { en } from "../messages/en.ts";
import type { AppMessages } from "../messages/index.ts";
import { sendFormAction } from "./send-form-action.ts";
import { waitForHydration } from "./wait-for-hydration.ts";

type RepositoryCopy = AppMessages["repositories"];

/** Waits until the Repository field on Settings searches the token's list (for specs that pick from it). */
export async function waitForRepositoryList(page: Page, copy: RepositoryCopy = en.repositories): Promise<void> {
  await expect(shown(page.getByPlaceholder(copy.searchPlaceholder))).toBeVisible({ timeout: 15_000 });
}

/**
 * Types a repository into the Repository field on Settings, presses Add, as a person does (list or not), and waits
 * until the action has answered and its result is rendered. The answer streams the whole layout (the sidebar shows
 * the new project), which under parallel workers and their scans takes longer than an assertion's 5 s (#195): the
 * caller's check of the result text then starts once the text is on the page. Asserts nothing about the outcome.
 */
export async function submitRepository(page: Page, name: string, copy: RepositoryCopy = en.repositories): Promise<void> {
  const field = page.getByRole("combobox", { name: copy.nameLabel, exact: true });
  // The Project groups card has its own Add: the one beside the Repository field is the repositories card's.
  const card = page.getByRole("region", { name: copy.heading });
  // Text typed before hydration is lost, and the empty required field then blocks the submit: no action at all.
  await waitForHydration(field);
  await sendFormAction(page, {
    fill: async () => {
      // eslint-disable-next-line no-restricted-syntax -- sendFormAction retries fill until the press sends the action
      if ((await field.inputValue()) !== name) {
        await field.fill(name);
      }
      await expect(field).toHaveValue(name);
    },
    press: () => card.getByRole("button", { name: copy.add, exact: true }).click(),
  });
  // The button reads "Checking access…" until the action's render commits; the result text comes in that render.
  await expect(card.getByRole("button", { name: copy.add, exact: true })).toBeEnabled();
}
