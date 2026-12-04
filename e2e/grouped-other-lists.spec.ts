import { authMessages } from "@softure-ai/auth";
import type { Locator, Page } from "@playwright/test";
import { submitLogin } from "@softure-ai/testing/playwright";
import { expect, shown, test } from "./test.ts";
import { captureEvidence } from "./capture-evidence.ts";
import { GROUPED_OTHER_REPOSITORIES, OWNER_EMAIL, OWNER_PASSWORD } from "./fixtures.ts";
import { scanUntilSettled } from "./scan-until-settled.ts";
import { submitRepository } from "./submit-repository.ts";
import { expectLayout, expectNoSidewaysScroll } from "./expect-layout.ts";
import { submitGroup } from "./submit-group.ts";

// Scan status, Packages and Deploys in the owner's project groups (CT-35), laid out like the Projects page (CT-32): one
// section per group in name order with its count, No group last, an empty group left out (Hazel has no app with a deploy
// workflow), every row unchanged; Packages shows the same groups as tabs (BD-4). The database is shared: the groups and repositories here are used by this spec only,
// and no count or position of another spec's group is fixed.
test.describe.configure({ mode: "serial" });

const OAK = "Oak desk";
const HAZEL = "Hazel desk";
const [OAK_APP, OAK_DOCS] = GROUPED_OTHER_REPOSITORIES.oak;
const [HAZEL_APP] = GROUPED_OTHER_REPOSITORIES.hazel;
const [STRAY_APP] = GROUPED_OTHER_REPOSITORIES.stray;
const ALL = [OAK_APP, OAK_DOCS, HAZEL_APP, STRAY_APP];

async function signIn(page: Page, path: string) {
  await page.goto(path);
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
}

function readSectionLabels(scope: Locator): Promise<string[]> {
  return scope.locator("section[aria-label^='Group: ']").evaluateAll((sections) => sections.map((section) => section.getAttribute("aria-label") ?? ""));
}

function section(scope: Locator | Page, group: string): Locator {
  return scope.getByRole("region", { name: `Group: ${group}`, exact: true });
}

function scanCard(page: Page): Locator {
  return page.getByRole("region", { name: "Projects", exact: true });
}

async function addGroup(page: Page, name: string, owner: string) {
  await submitGroup(page, name, owner);
  const form = page.getByRole("region", { name: "Project groups" }).getByRole("form", { name: "Project groups" });
  await expect(form.locator("[data-group-result]")).toContainText(`The group ${name} was added.`);
}

/**
 * Hazel before Oak, No group last; the given groups present, the absent ones not shown. `evaluateAll` does not wait,
 * so right after a navigation it can read the page before its group sections render: the check runs until it passes.
 */
async function expectSectionOrder(scope: Locator, { present, absent }: { readonly present: readonly string[]; readonly absent: readonly string[] }) {
  await expect(async () => {
    const labels = await readSectionLabels(scope);
    for (const group of present) {
      expect(labels).toContain(`Group: ${group}`);
    }
    for (const group of absent) {
      expect(labels).not.toContain(`Group: ${group}`);
    }
    if (present.includes(OAK) && present.includes(HAZEL)) {
      expect(labels.indexOf(`Group: ${HAZEL}`)).toBeLessThan(labels.indexOf(`Group: ${OAK}`));
    }
    expect(labels.at(-1)).toBe("Group: No group");
  }).toPass();
}

function packagesGroupTab(page: Page, group: string): Locator {
  return page.getByRole("navigation", { name: "Project groups", exact: true }).getByRole("link", { name: new RegExp(`^${group} ?\\d+ ?, `) });
}

function packagesProjectTabs(page: Page, group: string): Locator {
  return page.getByRole("navigation", { name: `Projects in ${group}`, exact: true }).getByRole("link");
}

/** Packages' group tabs: Hazel before Oak, No group last (polled: the strip may not have rendered yet). */
async function expectGroupTabOrder(page: Page) {
  const strip = page.getByRole("navigation", { name: "Project groups", exact: true });
  await expect(async () => {
    const labels = await strip.getByRole("link").allTextContents();
    const hazel = labels.findIndex((label) => label.startsWith(HAZEL));
    const oak = labels.findIndex((label) => label.startsWith(OAK));
    expect(hazel).toBeGreaterThanOrEqual(0);
    expect(hazel).toBeLessThan(oak);
    expect(labels.at(-1)).toMatch(/^No group/);
  }).toPass();
}

async function expectNoSideScroll(page: Page) {
  await expectNoSidewaysScroll(page);
}

test("Scan status, Packages and Deploys show one section per group, No group last, at 1280 px", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, "/settings");
  await addGroup(page, HAZEL, "hazel-labs");
  await addGroup(page, OAK, "oak-works");
  for (const fullName of ALL) {
    await submitRepository(page, fullName);
    await expect(page.getByRole("region", { name: "Watched repositories" }).getByRole("status").first()).toContainText(`${fullName} is now watched.`);
  }
  await scanUntilSettled(page, ALL);

  // Scan status: the sections inside the Projects card, each row keeping its read.
  await page.goto("/scan-status");
  const card = scanCard(page);
  await expect(card.getByRole("listitem").filter({ hasText: OAK_APP })).toBeVisible();
  await captureEvidence(page, { name: "01-scan-status", target: scanCard });
  await expectSectionOrder(card, { present: [OAK, HAZEL], absent: [] });
  await expect(section(card, OAK).getByRole("heading", { level: 2 })).toHaveText(`${OAK}2`);
  await expect(section(card, HAZEL).getByRole("heading", { level: 2 })).toHaveText(`${HAZEL}1`);
  const oakScan = card.getByRole("list", { name: `Projects by last read: ${OAK}`, exact: true }).getByRole("listitem");
  await expect(oakScan).toHaveText([new RegExp(OAK_APP), new RegExp(OAK_DOCS)]);
  await expect(oakScan.first().locator("[data-slot=list-entry-status]")).toHaveText("Read");
  await expect(card.getByRole("list", { name: "Projects by last read: No group", exact: true }).getByRole("listitem").filter({ hasText: STRAY_APP })).toHaveCount(1);

  // Packages: group tabs in the same order (BD-4), each group's projects as tabs without their owner.
  await page.goto("/packages");
  const main = shown(page.locator("main"));
  await expectGroupTabOrder(page);
  await packagesGroupTab(page, OAK).click();
  await expect(packagesGroupTab(page, OAK)).toHaveAttribute("aria-current", "page");
  await captureEvidence(page, { name: "02-packages", target: (current) => shown(current.locator("main")) });
  await expect(packagesGroupTab(page, OAK)).toHaveAccessibleName(new RegExp(`^${OAK} ?2 ?, `));
  await expect(packagesProjectTabs(page, OAK)).toHaveText([/^oak-app/, /^oak-docs/]);
  await packagesGroupTab(page, HAZEL).click();
  await expect(packagesProjectTabs(page, HAZEL)).toHaveText([/^hazel-app/]);
  await packagesGroupTab(page, "No group").click();
  await expect(packagesProjectTabs(page, "No group").filter({ hasText: /^stray-app/ })).toHaveCount(1);
  await expectLayout([main.getByText(/^(Last scan finished|No scan has finished yet)/), page.getByRole("navigation", { name: "Project groups", exact: true })], ([lastScan, strip]) => {
    expect(lastScan.y).toBeLessThan(strip.y);
  });

  // Deploys: only apps with a deploy workflow; Hazel has none, so no Hazel section.
  await page.goto("/deploys");
  await expect(main.locator(`[data-project="${OAK_APP}"]`)).toBeVisible();
  await captureEvidence(page, { name: "03-deploys", target: (current) => shown(current.locator("main")) });
  await expectSectionOrder(main, { present: [OAK], absent: [HAZEL] });
  const oakDeploys = main.getByRole("list", { name: `Apps with a deploy source: ${OAK}`, exact: true });
  await expect(section(main, OAK).getByRole("heading", { level: 2 })).toHaveText(`${OAK}1`);
  await expect(oakDeploys.locator("[data-project]")).toHaveCount(1);
  await expect(oakDeploys.locator(`[data-project="${OAK_APP}"] [data-deploy-result="passed"]`)).toHaveText("Deploy passed");
  await expect(main.getByRole("list", { name: "Apps with a deploy source: No group", exact: true }).locator(`[data-project="${STRAY_APP}"]`)).toHaveCount(1);
  await expect(main.locator(`[data-project="${OAK_DOCS}"], [data-project="${HAZEL_APP}"]`)).toHaveCount(0);
});

test.describe("on a 390 px phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the three screens stack their sections and fit without horizontal scroll", async ({ page }) => {
    await signIn(page, "/scan-status");
    const card = scanCard(page);
    await expect(section(card, OAK).getByRole("heading", { level: 2 })).toHaveText(`${OAK}2`);
    await expectSectionOrder(card, { present: [OAK, HAZEL], absent: [] });
    await expect(card.getByRole("list", { name: `Projects by last read: ${HAZEL}`, exact: true }).getByRole("listitem")).toHaveText([new RegExp(HAZEL_APP)]);
    await expectNoSideScroll(page);

    await page.goto("/packages");
    await expectGroupTabOrder(page);
    await expectNoSideScroll(page);

    await page.goto("/deploys");
    const main = shown(page.locator("main"));
    await expect(section(main, OAK).getByRole("heading", { level: 2 })).toHaveText(`${OAK}1`);
    await expectSectionOrder(main, { present: [OAK], absent: [HAZEL] });
    await expect(main.getByRole("list", { name: `Apps with a deploy source: ${OAK}`, exact: true }).locator(`[data-project="${OAK_APP}"]`)).toBeVisible();
    await expectNoSideScroll(page);
  });
});
