import type { Page } from "@playwright/test";
import { expect, shown } from "./test.ts";
import { E2E_ROUTINE_TOKEN } from "./fixtures.ts";
import { waitForHydration } from "./wait-for-hydration.ts";

/** Adds an enabled routine "Coordinator" with the fictional token to a project, from its Routines tab (CT-10). */
export async function addRoutine(page: Page, fullName: string, trigger: string) {
  await page.goto(`/projects/${fullName}?tab=routines`);
  // The card header's button opens the form in a dialog, which closes once the routine is saved.
  const openAdd = page.getByRole("region", { name: "Routines" }).getByRole("button", { name: "Add routine" });
  await waitForHydration(openAdd);
  await openAdd.click();
  const dialog = page.getByRole("dialog", { name: "Add a routine" });
  // The provider comes first and decides the fields below it; Claude Code is the one provider today.
  await expect(dialog.getByRole("combobox", { name: "Provider" })).toHaveText("Claude Code");
  // The dialog opens on its first field, not on the "?" before it, so no tooltip opens by itself.
  await expect(dialog.getByRole("combobox", { name: "Provider" })).toBeFocused();
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await expect(dialog.getByRole("combobox", { name: "Kind" })).toHaveText("Wake on a new cockpit issue");
  await dialog.getByLabel("Name", { exact: true }).fill("Coordinator");
  await dialog.getByLabel("Trigger id or fire URL", { exact: true }).fill(trigger);
  await dialog.getByLabel("Token", { exact: true }).fill(E2E_ROUTINE_TOKEN);
  await dialog.getByRole("button", { name: "Add routine" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(shown(page.locator("[data-routines]")).getByRole("listitem")).toHaveCount(1);
  // A new routine starts enabled.
  await expect(shown(page.locator("[data-routines]")).getByRole("switch", { name: "Routine Coordinator enabled" })).toBeChecked();
}
