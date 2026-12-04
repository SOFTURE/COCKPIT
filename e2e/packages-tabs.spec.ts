import type { Locator, Page } from "@playwright/test";
import { authMessages } from "@softure-ai/auth";
import { submitLogin } from "@softure-ai/testing/playwright";
import { expect, shown, test } from "./test.ts";
import { captureEvidence } from "./capture-evidence.ts";
import { expectLayout, expectNoSidewaysScroll } from "./expect-layout.ts";
import { expectTouchTarget } from "./expect-touch-target.ts";
import { OWNER_EMAIL, OWNER_PASSWORD, PACKAGES_TABS_REPOSITORIES } from "./fixtures.ts";
import { scanUntilSettled } from "./scan-until-settled.ts";
import { submitGroup } from "./submit-group.ts";
import { submitRepository } from "./submit-repository.ts";

// BD-4: Packages in group and project tabs. Birch crate holds a project behind npm (orange mark), Cedar crate a current
// one (green check). A worker's database holds other specs' groups too, so this spec opens its groups by their tabs or
// by a deep link and never relies on which group comes first.
test.describe.configure({ mode: "serial" });

const BIRCH = "Birch crate";
const CEDAR = "Cedar crate";
const BEHIND = PACKAGES_TABS_REPOSITORIES.behind;
const CURRENT = PACKAGES_TABS_REPOSITORIES.current;

async function signIn(page: Page, path: string) {
  await page.goto(path);
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
}

function groupStrip(page: Page): Locator {
  return page.getByRole("navigation", { name: "Project groups", exact: true });
}

function projectStrip(page: Page, group: string): Locator {
  return page.getByRole("navigation", { name: `Projects in ${group}`, exact: true });
}

function groupTab(page: Page, group: string): Locator {
  return groupStrip(page).getByRole("link", { name: new RegExp(`^${group} ?\\d+ ?, `) });
}

function projectTab(page: Page, group: string, name: string): Locator {
  return projectStrip(page, group).getByRole("link", { name: new RegExp(`^${name} ?, `) });
}

function card(page: Page, fullName: string): Locator {
  return page.getByRole("region", { name: fullName, exact: true });
}

function readQuery(page: Page): { readonly group: string | null; readonly project: string | null } {
  const url = new URL(page.url());
  return { group: url.searchParams.get("group"), project: url.searchParams.get("project") };
}

test("each group tab carries its worst project's mark, project tabs drop the owner and no card shows before choosing", async ({ page }) => {
  await signIn(page, "/settings");
  await submitGroup(page, BIRCH, "birch-crate");
  await submitGroup(page, CEDAR, "cedar-crate");
  for (const fullName of [BEHIND, CURRENT]) {
    await submitRepository(page, fullName);
    await expect(page.getByRole("region", { name: "Watched repositories" }).getByRole("status").first()).toContainText(`${fullName} is now watched.`);
  }
  await scanUntilSettled(page, [BEHIND, CURRENT]);

  await page.goto("/packages");
  await groupTab(page, BIRCH).click();
  await expect(groupTab(page, BIRCH)).toHaveAttribute("aria-current", "page");
  await expect(groupTab(page, BIRCH)).toHaveAccessibleName(new RegExp(`^${BIRCH} ?1 ?, needs an update$`));
  await expect(groupTab(page, BIRCH).locator("[data-slot=tab-bar-status]")).toHaveAttribute("data-tone", "warning");
  await expect(groupTab(page, CEDAR)).toHaveAccessibleName(new RegExp(`^${CEDAR} ?1 ?, all current$`));
  await expect(groupTab(page, CEDAR).locator("[data-slot=tab-bar-status]")).toHaveAttribute("data-tone", "success");

  // The project strip names the project without its owner, with its own mark; nothing chosen, so no card.
  const behindTab = projectTab(page, BIRCH, "birch-behind-app");
  await expect(behindTab).toHaveAccessibleName(/^birch-behind-app ?, needs an update$/);
  await expect(projectStrip(page, BIRCH)).not.toContainText("birch-crate/");
  await expect(projectStrip(page, BIRCH).locator("[aria-current=page]")).toHaveCount(0);
  await expect(shown(page.locator("[data-packages-summary]"))).toHaveText("1 of 1 projects need an update.");
  await expect(shown(page.locator("[data-packages-details]"))).toHaveCount(0);
  await captureEvidence(page, { name: "01-group-strip", target: (current) => shown(current.locator("main")) });

  await groupTab(page, CEDAR).click();
  await expect(projectTab(page, CEDAR, "cedar-current-app")).toHaveAccessibleName(/^cedar-current-app ?, all current$/);
  await expect(projectTab(page, CEDAR, "cedar-current-app").locator("[data-slot=tab-bar-status]")).toHaveAttribute("data-tone", "success");
  await expect(shown(page.locator("[data-packages-summary]"))).toHaveText("All packages current.");
  await expect(shown(page.locator("[data-packages-details]"))).toHaveCount(0);
});

test("choosing a project shows its card, the address keeps group and project, a reload keeps both", async ({ page }) => {
  await signIn(page, "/packages");
  await groupTab(page, BIRCH).click();
  await expect(groupTab(page, BIRCH)).toHaveAttribute("aria-current", "page");
  const birchGroup = readQuery(page).group;
  expect(birchGroup).toMatch(/^\d+$/);

  await projectTab(page, BIRCH, "birch-behind-app").click();
  await expect(projectTab(page, BIRCH, "birch-behind-app")).toHaveAttribute("aria-current", "page");
  const behind = card(page, BEHIND);
  await expect(behind.locator('[data-package="@softure-ai/skills"] [data-package-version="behind"]')).toHaveText("Behind");
  await expect(shown(page.locator("[data-packages-summary]"))).toHaveCount(0);
  expect(readQuery(page)).toEqual({ group: birchGroup, project: BEHIND });
  await captureEvidence(page, { name: "02-chosen-project", target: (current) => shown(current.locator("main")) });

  await page.reload();
  await expect(projectTab(page, BIRCH, "birch-behind-app")).toHaveAttribute("aria-current", "page");
  await expect(card(page, BEHIND)).toBeVisible();
  expect(readQuery(page)).toEqual({ group: birchGroup, project: BEHIND });
});

test("a project the group does not hold falls back to the group with no project chosen", async ({ page }) => {
  await signIn(page, `/packages?project=${encodeURIComponent(CURRENT)}`);
  // A project alone opens the group that holds it.
  await expect(groupTab(page, CEDAR)).toHaveAttribute("aria-current", "page");
  await expect(card(page, CURRENT)).toBeVisible();

  // Birch's own tab link names its group; with Cedar's project the address falls back to Birch with nothing chosen.
  const birchHref = (await groupTab(page, BIRCH).getAttribute("href")) ?? "";
  expect(birchHref).toMatch(/^\/packages\?group=\d+$/);
  await page.goto(`${birchHref}&project=${encodeURIComponent(CURRENT)}`);
  await expect(groupTab(page, BIRCH)).toHaveAttribute("aria-current", "page");
  await expect(projectStrip(page, BIRCH).locator("[aria-current=page]")).toHaveCount(0);
  await expect(shown(page.locator("[data-packages-summary]"))).toBeVisible();
  await expect(card(page, CURRENT)).toHaveCount(0);
});

test("the keyboard reaches both strips and Enter opens a tab", async ({ page }) => {
  await signIn(page, "/packages");
  const birch = groupTab(page, BIRCH);
  await birch.focus();
  await expect(birch).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(birch).toHaveAttribute("aria-current", "page");

  // Tab from the group strip's last tab lands on the project strip's first.
  const lastGroup = groupStrip(page).getByRole("link").last();
  await lastGroup.focus();
  await expect(lastGroup).toBeFocused();
  await page.keyboard.press("Tab");
  const behindTab = projectTab(page, BIRCH, "birch-behind-app");
  await expect(behindTab).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(behindTab).toHaveAttribute("aria-current", "page");
  await expect(card(page, BEHIND)).toBeVisible();
});

async function expectStripsInOneRow(page: Page, group: string) {
  for (const strip of [groupStrip(page), projectStrip(page, group)]) {
    const links = strip.getByRole("link");
    await expectLayout([links.first(), links.last()], ([first, last]) => {
      expect(Math.abs(first.y - last.y)).toBeLessThanOrEqual(1);
    });
  }
}

async function expectChosenInView(page: Page, strip: Locator) {
  await expectLayout([strip, strip.locator("[aria-current=page]")], ([nav, chosen]) => {
    expect(chosen.x).toBeGreaterThanOrEqual(nav.x - 1);
    expect(chosen.x + chosen.width).toBeLessThanOrEqual(nav.x + nav.width + 1);
  });
}

test("at 1280 px each strip is one row with the chosen tabs in view", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, `/packages?project=${encodeURIComponent(BEHIND)}`);
  await expect(card(page, BEHIND)).toBeVisible();
  await expectStripsInOneRow(page, BIRCH);
  await expectChosenInView(page, groupStrip(page));
  await expectChosenInView(page, projectStrip(page, BIRCH));
  await expectNoSidewaysScroll(page);
});

test.describe("on a 390 px phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the strips scroll inside themselves, keep the chosen tabs in view and are touch-sized", async ({ page }) => {
    await signIn(page, `/packages?project=${encodeURIComponent(BEHIND)}`);
    await expect(card(page, BEHIND)).toBeVisible();
    await expectStripsInOneRow(page, BIRCH);
    await expectChosenInView(page, groupStrip(page));
    await expectChosenInView(page, projectStrip(page, BIRCH));
    await expectTouchTarget(groupTab(page, BIRCH));
    await expectTouchTarget(projectTab(page, BIRCH, "birch-behind-app"));
    await expectNoSidewaysScroll(page);
  });
});
