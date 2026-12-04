import type { Page } from "@playwright/test";
import { authMessages } from "@softure-ai/auth";
import { submitLogin } from "@softure-ai/testing/playwright";
import { expect, test } from "./test.ts";
import { expectFieldHelp } from "./field-help.ts";
import { expectStateInRightColumn } from "./expect-row-state.ts";
import { OWNER_EMAIL, OWNER_PASSWORD, FAKE_FORGE_ORIGIN } from "./fixtures.ts";
import { openFromSidebar } from "./open-from-sidebar.ts";
import { submitRepository } from "./submit-repository.ts";
import { scanUntilSettled } from "./scan-until-settled.ts";
import { expectListEntryRows } from "./expect-list-entry-rows.ts";
import { expectResultBadge } from "./expect-result-badge.ts";
import { holdScanRefresh } from "./hold-scan-refresh.ts";
import { expectNoSidewaysScroll } from "./expect-layout.ts";
import { expectOutboundLinks } from "./expect-outbound-links.ts";

// CT-1: the nightly package updates of every watched project, from the fake forge's pull requests, runs and files
// and its fake npm registry (e2e/fake-forge.ts). Shares the database with the other specs: it watches repositories no
// other spec uses and looks only at their cards.
test.describe.configure({ mode: "serial" });

// Other specs' scans end every few seconds under the CI's load, and the header then refreshes the page; a refresh that
// fails reloads the page and drops the open help tooltip (SOFTURE/COCKPIT#169). header-refresh.spec covers the refresh
// itself.
test.beforeEach(async ({ page }) => {
  await holdScanRefresh(page);
});

const PROJECTS = ["example-org/packages-merged-app", "example-org/packages-red-app", "example-org/packages-held-app", "example-org/packages-new-app"] as const;

async function signIn(page: Page, path: string) {
  await page.goto(path);
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
}

function card(page: Page, name: string) {
  return page.getByRole("region", { name, exact: true });
}

/** Opens one project's tab by its deep link (BD-4: a card shows only once its project tab is chosen). */
async function openProject(page: Page, name: string) {
  await page.goto(`/packages?project=${encodeURIComponent(name)}`);
  await expect(card(page, name)).toBeVisible();
}

test("the Packages page shows each project's last update, held packages and versions behind npm", async ({ page }) => {
  await signIn(page, "/settings");
  for (const name of PROJECTS) {
    await submitRepository(page, name);
    await expect(page.getByRole("status").first()).toContainText(`${name} is now watched.`);
  }
  await scanUntilSettled(page, PROJECTS);
  // The rows are read; from here other specs' scans must not refresh the page under its open tooltip (#169).
  await holdScanRefresh(page);

  await page.goto("/");
  await openFromSidebar(page, { link: "Packages", path: "/packages", heading: "Packages" });
  await openProject(page, "example-org/packages-merged-app");

  // Merged, with one key package behind the newest on npm.
  const merged = card(page, "example-org/packages-merged-app");
  await expect(merged.locator('[data-package-update="merged"]')).toHaveText("Merged");
  await expect(merged.getByRole("link", { name: "#50" })).toHaveAttribute("href", `${FAKE_FORGE_ORIGIN}/example-org/packages-merged-app/pull/50`);
  await expectOutboundLinks(page);
  await expect(merged).toContainText("1 behind");
  const skills = merged.locator('[data-package="@softure-ai/skills"]');
  await expect(skills).toHaveAttribute("data-package-behind", "true");
  await expect(skills).toContainText("In the lockfile: 0.35.0");
  await expect(skills).toContainText("Newest: 0.36.0");
  await expect(skills).toContainText("Behind");
  await expect(skills.locator('[data-slot=result-badge][data-tone="warning"]')).toHaveText("Behind");
  await expectResultBadge(page, skills, { attribute: ["data-package-version", "behind"], tone: "warning", word: "Behind" });
  // CT-19: a package's state sits on top of its row's right column.
  await expectStateInRightColumn(page, skills, "Behind");
  await expectListEntryRows(page, merged.getByRole("list", { name: "SOFTURE packages, key ones first" }), "27-packages-versions");
  await expect(merged.locator('[data-package="@softure-ai/auth"] [data-slot=result-badge][data-tone="success"]')).toHaveText("Current");
  await expect(merged.locator('[data-package="@softure-ai/auth"]')).toHaveAttribute("data-package-behind", "false");
  // The key packages come first.
  await expect(merged.locator("[data-package]").first()).toHaveAttribute("data-package", "@softure-ai/skills");
  await expect(merged).toContainText("Nothing held back.");

  // Open and red, named by its failing job.
  await openProject(page, "example-org/packages-red-app");
  const red = card(page, "example-org/packages-red-app");
  await expect(red.locator('[data-package-update="failed"]')).toHaveText("Red: e2e");

  // A held package with its issue.
  await openProject(page, "example-org/packages-held-app");
  const held = card(page, "example-org/packages-held-app");
  const heldUi = held.locator('[data-held-package="@softure-ai/ui"]');
  await expect(heldUi.getByRole("link", { name: "SOFTURE/AI#123" })).toHaveAttribute("href", /\/SOFTURE\/AI\/issues\/123$/);
  await expect(heldUi).toContainText("since 2026-11-20");
  await expectListEntryRows(page, held.getByRole("list", { name: "Held packages" }), "28-packages-held");
  await expect(held.locator('[data-package="@softure-ai/ui"]')).toHaveAttribute("data-package-behind", "true");

  // No update yet.
  await openProject(page, "example-org/packages-new-app");
  const none = card(page, "example-org/packages-new-app").locator('[data-package-update="none"]');
  await expect(none).toHaveText("No package update yet");
  await expectFieldHelp(page, {
    button: card(page, "example-org/packages-new-app").getByRole("button", { name: "Help: No package update yet" }),
    text: "The nightly routine has not opened a pull request in this project.",
    describes: none,
  });

  // A project without package.json is left out: it has no project tab.
  await expect(page.getByRole("navigation", { name: /^Projects in / }).getByRole("link", { name: /^alpha-app ?, / })).toHaveCount(0);
});

test("the Packages page fits a phone at 390 px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, `/packages?project=${encodeURIComponent("example-org/packages-held-app")}`);
  await expect(card(page, "example-org/packages-held-app")).toBeVisible();
  await expectNoSidewaysScroll(page);
});
