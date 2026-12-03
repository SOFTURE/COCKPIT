import { authMessages } from "@softure-ai/auth";
import type { Locator, Page } from "@playwright/test";
import { submitLogin } from "@softure-ai/testing/playwright";
import { expect, test } from "./test.ts";
import { captureEvidence } from "./capture-evidence.ts";
import { expectLayout, expectNoSidewaysScroll } from "./expect-layout.ts";
import { OWNER_EMAIL, OWNER_PASSWORD, PLAN_REPOSITORIES } from "./fixtures.ts";
import { openFromSidebar } from "./open-from-sidebar.ts";
import { CHECKED_AT, scanUntilSettled } from "./scan-until-settled.ts";
import { submitGroup } from "./submit-group.ts";
import { submitRepository } from "./submit-repository.ts";

// The Board (PL-1): every open roadmap item of every watched project in five columns, under its roadmap. The board
// shows every project of the shared database, so this spec puts its own projects in a group of their own and filters
// the board by it before reading exact cards. plank-app fills every derived column, plank-web has a whole-roadmap
// promotion, plank-lost's state does not read.
test.describe.configure({ mode: "serial" });

const GROUP = "Plank desk";
const [PLANK_APP, PLANK_WEB, PLANK_LOST] = PLAN_REPOSITORIES;
type ColumnName = "Backlog" | "Next" | "Sent" | "In progress" | "Done";
let groupAddress = "";

async function signIn(page: Page, path: string) {
  await page.goto(path);
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
}

function column(page: Page, name: ColumnName): Locator {
  return page.getByRole("region", { name, exact: true });
}

function roadmapGroup(scope: Locator, project: string, slug: string): Locator {
  return scope.locator(`[data-roadmap-group="${project}#${slug}"]`);
}

function cards(scope: Locator): Locator {
  return scope.locator("[data-card]");
}

/** The card IDs of one roadmap group, in order; the list renders on the server, so the read is polled. */
async function expectCards(scope: Locator, ids: readonly string[]) {
  await expect(cards(scope)).toHaveCount(ids.length);
  await expect(async () => {
    expect(await cards(scope).evaluateAll((elements) => elements.map((element) => element.getAttribute("data-card")))).toEqual(ids);
  }).toPass();
}

test("the Board shows each project's items in their columns, under their roadmap, at 1280 px", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, "/settings");
  await submitGroup(page, GROUP, "plank-works");
  await expect(page.getByRole("region", { name: "Project groups" }).locator("[data-group-result]")).toContainText(`The group ${GROUP} was added.`);
  for (const fullName of PLAN_REPOSITORIES) {
    await submitRepository(page, fullName);
    await expect(page.getByRole("region", { name: "Watched repositories" }).getByRole("status").first()).toContainText(`${fullName} is now watched.`);
  }
  await scanUntilSettled(page, { [PLANK_APP]: CHECKED_AT, [PLANK_WEB]: CHECKED_AT, [PLANK_LOST]: "No state yet" });

  // The sidebar lists the Board right after Inbox and opens it.
  await page.goto("/inbox");
  const main = page.getByRole("list", { name: "Main" }).getByRole("link");
  await expect(main.nth(0)).toHaveText("Inbox");
  await expect(main.nth(1)).toHaveText("Board");
  await openFromSidebar(page, { link: "Board", path: "/plan", heading: "Board" });

  // The group filter: one group at a time, kept in the address.
  await page.getByRole("button", { name: /^Group:\s*All projects/ }).click();
  await page.getByRole("menuitemradio", { name: GROUP }).click();
  await expect(page).toHaveURL(/\/plan\?group=\d+/);
  await expect(page.locator(`[data-group-filter]`)).not.toHaveAttribute("data-group-filter", "all");
  // Only the group: the filter's link also keeps the column shown then, which the later test must choose itself.
  groupAddress = `?group=${new URL(page.url()).searchParams.get("group") ?? ""}`;
  await expect(page.getByRole("button", { name: new RegExp(`^Group:\\s*${GROUP}`) })).toBeVisible();

  // Each column's heading carries its count; the board holds only this group's projects now.
  for (const [name, count] of [["Backlog", 2], ["Next", 0], ["Sent", 5], ["In progress", 1], ["Done", 2]] as const) {
    await expect(column(page, name).getByRole("heading", { level: 2 })).toHaveText(name);
    await expect(column(page, name).locator("[data-count]")).toHaveText(String(count));
  }
  await expect(page.locator("[data-plan-unreadable]")).toHaveText(`Not shown, the state of these projects does not read: ${PLANK_LOST}`);

  // Backlog: the queued roadmap and the put-off one, folded until opened.
  const backlog = column(page, "Backlog");
  const plankV2 = roadmapGroup(backlog, PLANK_APP, "plank-v2");
  const later = roadmapGroup(backlog, PLANK_APP, "later");
  await expect(plankV2.locator("[data-roadmap-project]")).toHaveText("plank-app");
  await expect(plankV2.locator("[data-roadmap-title]")).toHaveText("Plank v2");
  await expect(later.locator("[data-roadmap-kind-chip]")).toHaveText("Put off");
  await expect(cards(plankV2).first()).toBeHidden();
  await plankV2.locator("summary").click();
  await expectCards(plankV2, ["PV-1"]);
  await expect(cards(plankV2).first()).toBeVisible();
  await later.locator("summary").click();
  await expectCards(later, ["LT-1"]);
  await expect(later.locator("[data-card-chip=blocked]")).toHaveText("Blocked");

  // Next: empty until the owner picks (PL-2).
  await expect(column(page, "Next").locator("[data-column-empty]")).toHaveText("Items you pick to build next land here, in your order.");

  // Sent: the active roadmap's items not started, the promoted item, the promoted roadmap's items; open.
  const sent = column(page, "Sent");
  await expectCards(roadmapGroup(sent, PLANK_APP, "plank-v1"), ["PK-4", "PK-5"]);
  await expect(roadmapGroup(sent, PLANK_APP, "plank-v1").locator("[data-roadmap-kind-chip]")).toHaveText("Active");
  await expectCards(roadmapGroup(sent, PLANK_APP, "plank-v2"), ["PV-2"]);
  await expectCards(roadmapGroup(sent, PLANK_WEB, "web-v2"), ["WB-1", "WB-2"]);
  await expect(cards(roadmapGroup(sent, PLANK_WEB, "web-v2")).first()).toBeVisible();

  // In progress with its stage; Done with the deploy wait; carried and dropped items nowhere.
  const inProgress = roadmapGroup(column(page, "In progress"), PLANK_APP, "plank-v1");
  await expectCards(inProgress, ["PK-3"]);
  await expect(inProgress.locator("[data-card-chip=stage]")).toHaveText("implement 1/2");
  const done = roadmapGroup(column(page, "Done"), PLANK_APP, "plank-v1");
  await expectCards(done, ["PK-1", "PK-2"]);
  await expect(done.locator("[data-card=PK-2] [data-card-chip=deploy]")).toHaveText("Waits for deploy");
  await expect(done.locator("[data-card=PK-1] [data-card-chip]")).toHaveCount(0);
  await expect(page.locator("[data-card=PK-6], [data-card=PV-3]")).toHaveCount(0);

  // The roadmap header links to its roadmap page.
  await expect(roadmapGroup(sent, PLANK_APP, "plank-v1").locator("[data-roadmap-link]")).toHaveAttribute("href", `/projects/${PLANK_APP}/roadmaps/plank-v1`);

  // A card opens its details: status, what blocks it, the project, a link to the item on its roadmap.
  await sent.getByRole("button", { name: "Open PK-5" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "planks are varnished" })).toBeVisible();
  await expect(dialog.getByRole("row").filter({ hasText: "Blocked by" })).toContainText("SOFTURE/AI#1");
  await expect(dialog.getByRole("row").filter({ hasText: "Project" })).toContainText(PLANK_APP);
  await expect(dialog.getByRole("link", { name: "Open on the roadmap" })).toHaveAttribute("href", `/projects/${PLANK_APP}/roadmaps/plank-v1#item-PK-5`);
  await expect(async () => {
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden({ timeout: 1_000 });
  }).toPass();
  await sent.getByRole("button", { name: "Open PV-2" }).click();
  await expect(dialog.getByRole("link", { name: "#101" })).toHaveAttribute("href", /\/plank-works\/plank-app\/issues\/101$/);
  await expect(async () => {
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden({ timeout: 1_000 });
  }).toPass();

  // At 1280 px the five columns sit side by side in one row, equally wide, and the page never scrolls sideways.
  await expect(page.getByRole("navigation", { name: "Board columns" })).toBeHidden();
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await expectLayout(
      [column(page, "Backlog"), column(page, "Next"), column(page, "Sent"), column(page, "In progress"), column(page, "Done")] as const,
      (boxes) => {
        const [first] = boxes;
        boxes.reduce((previous, box) => {
          expect(Math.abs(box.y - first.y)).toBeLessThanOrEqual(1);
          expect(Math.abs(box.width - first.width)).toBeLessThanOrEqual(1);
          if (previous !== null) {
            expect(box.x).toBeGreaterThanOrEqual(previous.x + previous.width - 1);
          }
          return box;
        }, null as (typeof boxes)[number] | null);
      },
    );
    await expectNoSidewaysScroll(page);
  }
  await page.emulateMedia({ colorScheme: "light" });
  await captureEvidence(page, { name: "01-board", target: (current) => current.locator("main") });
});

test("below 1280 px the Board shows one column at a time behind tabs, kept in the address", async ({ page }) => {
  test.skip(groupAddress === "", "the first test sets up the group");
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, `/plan${groupAddress}`);
  const tabs = page.getByRole("navigation", { name: "Board columns" });
  await expect(tabs).toBeVisible();
  // Next is empty, so Backlog is shown first.
  await expect(tabs.getByRole("link", { name: /^Backlog/ })).toHaveAttribute("aria-current", "page");
  await expect(column(page, "Backlog")).toBeVisible();
  await expect(column(page, "Sent")).toBeHidden();
  await expectNoSidewaysScroll(page);

  await tabs.getByRole("link", { name: /^Sent/ }).click();
  await expect(page).toHaveURL(/[?&]column=sent/);
  await expect(page).toHaveURL(/[?&]group=\d+/);
  await expect(column(page, "Sent")).toBeVisible();
  await expect(column(page, "Backlog")).toBeHidden();
  await expectCards(roadmapGroup(column(page, "Sent"), PLANK_WEB, "web-v2"), ["WB-1", "WB-2"]);
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await expectNoSidewaysScroll(page);
    await expectLayout([column(page, "Sent"), cards(column(page, "Sent")).first()], ([section, card]) => {
      expect(card.x + card.width).toBeLessThanOrEqual(section.x + section.width);
    });
  }
  await page.emulateMedia({ colorScheme: "light" });
  await captureEvidence(page, { name: "02-board-sent", target: (current) => current.locator("main") });
});
