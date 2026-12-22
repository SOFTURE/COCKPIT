import type { Locator, Page } from "@playwright/test";
import { authMessages } from "@softure-ai/auth";
import { submitLogin } from "@softure-ai/testing/playwright";
import { expect, shown, test } from "./test.ts";
import { captureEvidence } from "./capture-evidence.ts";
import { projectEntryRows } from "./entry-rows.ts";
import { expectLinesUnderTitle } from "./expect-id-columns.ts";
import { expectFoldRowColumn } from "./expect-fold-row-column.ts";
import { expectStateInRightColumn } from "./expect-row-state.ts";
import { FAKE_FORGE_PORT, OWNER_EMAIL, OWNER_PASSWORD } from "./fixtures.ts";
import { holdScanRefresh } from "./hold-scan-refresh.ts";
import { submitRepository } from "./submit-repository.ts";
import { scanUntilSettled } from "./scan-until-settled.ts";
import { expectListEntryRows } from "./expect-list-entry-rows.ts";
import { closeEntry, openEntry, sendAnswer } from "./open-entry.ts";
import { expectLayout, expectNoSidewaysScroll } from "./expect-layout.ts";
import { expectOutboundLinks } from "./expect-outbound-links.ts";

// Shares the database with the other specs: it watches repositories no other spec uses and looks only at their pages.
test.describe.configure({ mode: "serial" });

// Other specs' scans end every few seconds under the CI's load, and the header then refreshes the page; a refresh that
// fails reloads the page and cancels a tab click on its way (SOFTURE/COCKPIT#168). header-refresh.spec covers the
// refresh itself.
test.beforeEach(async ({ page }) => {
  await holdScanRefresh(page);
});

const FORGE = `http://127.0.0.1:${String(FAKE_FORGE_PORT)}`;
/**
 * How long the roadmap page may take to open: it reads its file from the forge on every open (after picking the token
 * that reads the repository), which under the CI's four workers sharing two cores outlasts the 5-second default.
 */
const OPEN_FROM_FORGE_MS = 15_000;

async function signIn(page: Page, path: string) {
  await page.goto(path);
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
}

/** One tab of the project page's tab bar (CT-5), by its key. */
function tab(page: Page, key: string) {
  return page.getByRole("navigation", { name: "Sections of this project" }).locator(`[data-tab="${key}"]`);
}

/**
 * Opens a tab and waits for the document it loads: a tab is a plain link, so the click loads a whole new document, and
 * a link of that document clicked before it has loaded can be lost while the page starts up. The same holds for the
 * page the tab sits on: the click waits until that page has loaded too. The wait is the navigation itself (the tab's
 * address, then its load), bounded by the test's budget: under the CI's four workers the server render of the next
 * document alone can outlast the 5-second expect default (SOFTURE/COCKPIT#168).
 */
async function openTab(page: Page, key: string) {
  await page.waitForLoadState("load");
  const href = await tab(page, key).getAttribute("href");
  if (href === null) {
    throw new Error(`The ${key} tab has no address`);
  }
  await tab(page, key).click();
  await page.waitForURL((url) => `${url.pathname}${url.search}` === href, { waitUntil: "load" });
  await expect(tab(page, key)).toHaveAttribute("aria-current", "page");
}

async function expectTab(page: Page, key: string, label: string, count: number | null) {
  await expect(tab(page, key)).toContainText(label);
  const counter = tab(page, key).locator('[data-slot="tab-bar-count"]');
  if (count === null) {
    await expect(counter).toHaveCount(0);
  } else {
    await expect(counter).toHaveText(String(count));
  }
}

/**
 * An opened roadmap item keeps one inset: the row (the theme's FoldRow with its right column) fills the card's content
 * box, its bar starts on the row's edge, and the bar's content (the chevron first) and the details table both start
 * 8 px inside it. The chevron's own box is not measured: it rotates when the row opens, and a box read mid-turn is
 * wider than the icon.
 */
async function expectOneRowInset(row: Locator) {
  const summary = row.locator('[data-slot="fold-row-summary"]');
  await expect.poll(() => summary.evaluate((element) => getComputedStyle(element).paddingLeft)).toBe("8px");
  await expectLayout([row, row.locator('[data-slot="fold-row-with-actions"]'), summary, row.getByRole("table")], ([box, foldRow, bar, details]) => {
    expect(foldRow.x).toBeCloseTo(box.x, 0);
    expect(foldRow.width).toBeCloseTo(box.width, 0);
    expect(bar.x).toBeCloseTo(box.x, 0);
    expect(details.x - box.x).toBeCloseTo(8, 0);
  });
}

// The project page flow runs as serial steps, each within the default test budget under the CI's four-worker load:
// as one test it came to 27 s of the 30 s budget there (master run 45791785761).
test("the projects for the project page are watched and read", async ({ page }) => {
  await signIn(page, "/settings");
  for (const name of ["example-org/omicron-app", "example-org/pi-app", "example-org/rho-app"]) {
    await submitRepository(page, name);
    await expect(page.getByRole("status").first()).toContainText(`${name} is now watched.`);
  }
  await scanUntilSettled(page, ["example-org/omicron-app", "example-org/pi-app", "example-org/rho-app"]);
});

test("a project page opens from the overview on its Waiting tab, with tabs that carry icons and counters", async ({ page }) => {
  await signIn(page, "/projects");
  // The overview links to the page.
  await shown(page.locator('[data-project="example-org/omicron-app"]')).getByRole("link", { name: "example-org/omicron-app", exact: true }).click();
  await expect(page.getByRole("heading", { name: "example-org/omicron-app", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open the repository" })).toHaveAttribute("href", `${FORGE}/example-org/omicron-app`);
  await expectOutboundLinks(page);

  // CT-5: the sections are tabs with icons and counters; what waits for the owner opens first.
  await expectTab(page, "waiting", "Waiting", 1);
  await expectTab(page, "roadmaps", "Roadmaps", 2);
  await expectTab(page, "changes", "Changes", 2);
  await expect(tab(page, "production")).toHaveCount(0);
  await expect(tab(page, "waiting")).toHaveAttribute("aria-current", "page");
  await expect(tab(page, "waiting").locator("svg")).toHaveCount(1);
  await expect(page.getByRole("region", { name: "Active roadmap" })).toHaveCount(0);
});

test("the Roadmaps tab has its own address and shows the items in order and the queued roadmaps", async ({ page }) => {
  await signIn(page, "/projects/example-org/omicron-app");
  // A tab is a link: it has its own address.
  await openTab(page, "roadmaps");
  await expect(page).toHaveURL(/\/projects\/example-org\/omicron-app\?tab=roadmaps$/);
  await expect(tab(page, "roadmaps")).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("region", { name: "Waiting for you" })).toHaveCount(0);

  // FR-10: five items with ID, outcome and stage, in roadmap order.
  const items = page.getByRole("list", { name: "Roadmap items, in roadmap order" }).getByRole("listitem");
  await expect(items).toHaveCount(5);
  await expect(items.locator("[data-stage]")).toHaveText(["implement 2/3", "Ready to merge", "Blocked", "Ready", "Ready"]);
  await expect(items.nth(0)).toContainText("OM-4");
  await expect(items.nth(0)).toContainText("Search across notes");
  await expect(items.nth(0)).toContainText("phase 2 of 3");
  await expect(items.nth(2)).toContainText("waits for an upstream fix");
  await expect(items.nth(0).getByRole("link", { name: "Open the change" })).toHaveAttribute("href", `${FORGE}/example-org/omicron-app/tree/main/context/changes/omicron-om-4`);
  await expect(items.nth(1).getByRole("link")).toHaveCount(0);
  // The detail line with "Open the change" starts where the item's text starts, not under its ID (both widths).
  await expectLinesUnderTitle(page, items.nth(0), { lines: 1 });
  // CT-19: each list keeps its state on top of the right column.
  await expectStateInRightColumn(page, items.nth(0), "implement 2/3");
  await expectListEntryRows(page, page.getByRole("list", { name: "Roadmap items, in roadmap order" }), "29-project-items");
  await expect(page.getByRole("region", { name: "Active roadmap" })).toContainText("omicron-v1 · Omicron v1");
  await expect(page.getByRole("region", { name: "Active roadmap" })).toContainText("3 of 8 done");
  await expect(page.getByRole("region", { name: "Active roadmap" }).getByRole("link", { name: "Open the roadmap" })).toHaveAttribute("href", "/projects/example-org/omicron-app/roadmaps/omicron-v1");

  // Queued roadmaps with their start condition.
  const queued = page.getByRole("list", { name: "Queued roadmaps" }).getByRole("listitem");
  await expect(queued).toHaveCount(1);
  await expect(queued).toContainText("Omicron v2");
  await expect(queued).toContainText("Starts: after omicron-v1 is released");
  await expectListEntryRows(page, page.getByRole("list", { name: "Queued roadmaps" }), "16-project-queued");
  await expect(queued.getByRole("link", { name: "Omicron v2" })).toHaveAttribute("href", "/projects/example-org/omicron-app/roadmaps/omicron-v2");
});

test("the Changes tab shows the open changes and the back button returns to the previous tab", async ({ page }) => {
  // The Roadmaps tab is reached by its link, as a person does, so the back button has it to return to.
  await signIn(page, "/projects/example-org/omicron-app");
  await openTab(page, "roadmaps");
  await openTab(page, "changes");
  await expect(page).toHaveURL(/\?tab=changes$/);
  const changes = page.getByRole("list", { name: "Open changes" }).getByRole("listitem");
  await expect(changes).toHaveCount(2);
  await expect(changes.nth(1)).toContainText("Fix the dates of imported notes");
  await expect(changes.nth(1)).toContainText("planned");
  await expectStateInRightColumn(page, changes.nth(1), "planned");
  await expectListEntryRows(page, page.getByRole("list", { name: "Open changes" }), "17-project-changes");
  await expect(changes.nth(1).getByRole("link", { name: "fix-note-dates" })).toHaveAttribute("href", `${FORGE}/example-org/omicron-app/tree/main/context/changes/fix-note-dates`);

  // The back button returns to the previous tab.
  await page.goBack();
  await expect(tab(page, "roadmaps")).toHaveAttribute("aria-current", "page");
});

test("an entry is answered from the Waiting tab, which the reload keeps", async ({ page }) => {
  await signIn(page, "/projects/example-org/omicron-app?tab=changes");
  // The entry answers exactly as in the inbox (FR-5), from the Waiting tab, which the reload keeps.
  await openTab(page, "waiting");
  await expect(page).toHaveURL(/\?tab=waiting$/);
  const entry = projectEntryRows(page);
  await expect(entry).toHaveCount(1);
  await expect(entry).toContainText("Approve the omicron-app sharing scope");
  const dialog = await openEntry(entry);
  await dialog.getByRole("group", { name: "Your answer" }).getByRole("button", { name: "Later" }).click();
  await sendAnswer(dialog);
  await expect(dialog.getByRole("link", { name: "Later · issue #1" })).toBeVisible({ timeout: 10_000 });
  await closeEntry(dialog);
  await expect(entry.getByRole("link", { name: "Later · issue #1" })).toBeVisible();
  await page.reload();
  await expect(tab(page, "waiting")).toHaveAttribute("aria-current", "page");
  await expect(projectEntryRows(page)).toContainText("Sent");
  await expectStateInRightColumn(page, projectEntryRows(page), "Sent");
});

test("a project without an active roadmap says so", async ({ page }) => {
  await signIn(page, "/projects/example-org/rho-app?tab=roadmaps");
  await expect(page.getByRole("region", { name: "Active roadmap" })).toContainText("This project has no active roadmap.");
  await expect(page.getByRole("region", { name: "Queued roadmaps" })).toContainText("No roadmap is queued.");
  await expectTab(page, "waiting", "Waiting", 0);
  await expectTab(page, "roadmaps", "Roadmaps", 0);
  await openTab(page, "waiting");
  await expect(page.getByRole("region", { name: "Waiting for you" })).toContainText("Nothing in this project waits for you.");
});

test("the read status sits on the row of History and Open the repository, on the right, at both widths", async ({ page }) => {
  await signIn(page, "/projects/example-org/omicron-app");
  const header = shown(page.locator('[data-slot="page-header"]'));
  const history = page.getByRole("link", { name: "History", exact: true });
  const status = header.locator('[data-slot="page-status"]');
  const badge = status.locator("[data-read-status]");
  await expect(badge).toHaveText("Read");
  await expect(status).toContainText(/Read \w{3} \d+, \d{4}/);
  await expect(status).toContainText(/State updated \w{3} \d+, \d{4}/);
  // At 1280 px the badge shares the buttons' line and the status ends on the header's right edge.
  await expectLayout([history, badge, status, header], ([button, read, line, box]) => {
    expect(Math.abs(button.y + button.height / 2 - (read.y + read.height / 2)), "the badge sits on the buttons' line").toBeLessThanOrEqual(2);
    expect(read.x, "the badge sits right of the buttons").toBeGreaterThan(button.x + button.width);
    expect(line.x + line.width, "the status ends on the header's right edge").toBeCloseTo(box.x + box.width, 0);
  });
  await captureEvidence(page, { name: "01-project-header", target: (current) => shown(current.locator('[data-slot="page-header"]')) });
  // On a phone the status may wrap under the buttons, but it keeps to the right and nothing scrolls sideways.
  await page.setViewportSize({ width: 390, height: 844 });
  await expectLayout([status, header], ([line, box]) => {
    expect(line.x + line.width, "the status keeps to the header's right edge").toBeCloseTo(box.x + box.width, 0);
  });
  await expectNoSidewaysScroll(page);
});

test("when the last read failed the page keeps the last good data and names the failure with its time", async ({ page, request }) => {
  expect((await request.post(`${FORGE}/__refuse-state/example-org/pi-app`)).ok()).toBe(true);
  await signIn(page, "/scan-status");
  await scanUntilSettled(page, { "example-org/pi-app": "Not readable" });

  // RP-1: the failed read is the Error tab's state row, the tab the page opens on.
  await page.goto("/projects/example-org/pi-app");
  await expect(tab(page, "error")).toHaveAttribute("aria-current", "page");
  const failure = page.getByRole("region", { name: "Broken" }).locator('[data-broken-reason="state_unreadable"]');
  await expect(failure).toContainText("Its context/state.json could not be read.");
  await expect(failure).toContainText("The last read failed: Not readable");
  await expect(failure).toContainText(/The page shows the last good read, from \w{3} \d+, \d{4}/);
  await page.goto("/projects/example-org/pi-app?tab=roadmaps");
  await expect(shown(page.getByText("The last read failed"))).toHaveCount(0);
  await expect(page.getByRole("list", { name: "Roadmap items, in roadmap order" }).getByRole("listitem")).toContainText("AL-1");
});

test("a roadmap opens inside COCKPIT, parsed from its file: items with status, details, orders and owner steps", async ({ page }) => {
  await signIn(page, "/projects/example-org/omicron-app");
  // What waits for the owner is the tab that opens first.
  await expect(tab(page, "waiting")).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("region").first()).toHaveAccessibleName("Waiting for you");
  await expect(projectEntryRows(page)).toContainText("from roadmap.md");
  await openTab(page, "roadmaps");
  await page.getByRole("region", { name: "Active roadmap" }).getByRole("link", { name: "Open the roadmap" }).click();
  await expect(page).toHaveURL(/\/roadmaps\/omicron-v1$/, { timeout: OPEN_FROM_FORGE_MS });

  await expect(page.getByRole("heading", { name: "Omicron v1", level: 1 })).toBeVisible({ timeout: OPEN_FROM_FORGE_MS });
  await expect(page.getByRole("link", { name: "Open on GitHub" })).toHaveAttribute("href", `${FORGE}/example-org/omicron-app/blob/main/context/foundation/roadmap.md`);
  await expect(shown(page.locator("[data-fallback]"))).toHaveCount(0);
  const items = page.getByRole("list", { name: "Roadmap items, in roadmap order" }).locator(":scope > li");
  await expect(items).toHaveCount(8);
  await expect(items.locator("[data-stage]")).toHaveText([
    "Done",
    "Done",
    "Done",
    "In progress",
    "Ready to merge",
    "Blocked",
    "Ready",
    "Ready",
  ]);
  await expect(items.locator("[data-status-detail]")).toHaveText(["Stage: implement 2/3", "waits for an upstream fix"]);
  const search = shown(page.locator('[data-item="OM-4"]'));
  await expect(search).toContainText("Search across notes");
  await expect(search).toContainText("ranked by how recently it changed.");
  await search.getByText("Search across notes").click();
  await expect(search.getByRole("table", { name: "Details of OM-4" })).toContainText("M");
  await expect(search).toContainText("Which index fits the note volume?");
  await expect(search.getByRole("link", { name: "OM-3" })).toHaveAttribute("href", "#item-OM-3");
  await expectOneRowInset(search);
  // The status detail and the outcome start where the title starts, not under the ID (both widths).
  await expectLinesUnderTitle(page, search, { lines: 2 });
  await captureEvidence(page, { name: "01-roadmap-items", target: (current) => shown(current.locator("[aria-labelledby=roadmap-items]")) });
  // CT-25: the status sits in the FoldRow's right column (beside the bar at 1280 px, under it at 390 px).
  await expectFoldRowColumn(page, search, { hasAction: false });
  await expectFoldRowColumn(page, shown(page.locator('[data-item="OM-6"]')), { hasAction: false });
  // A link to another item scrolls to that item's row.
  await search.getByRole("link", { name: "OM-3" }).click();
  await expect(page).toHaveURL(/#item-OM-3$/);
  await expect(shown(page.locator('[data-item="OM-3"]'))).toBeInViewport();
  // The item closes again on its bar.
  await search.getByText("Search across notes").click();
  await expect(search.getByRole("table", { name: "Details of OM-4" })).toBeHidden();
  await expect(page.getByRole("region", { name: "Overview" })).toContainText("3 of 8 done");
  const orders = page.getByRole("region", { name: "Run-wide orders" });
  await expect(orders).toContainText("after OM-8");
  // A colon inside code in an order's label does not cut it: the label stays whole and its code shows as a note.
  await expect(orders.locator('[data-order="Owner at the keyboard"]')).toContainText("OM-7");
  // "Mode: owner" only repeats "Owner at the keyboard", so no note shows under it.
  await expect(orders.locator('[data-order="Owner at the keyboard"] [data-order-note]')).toHaveCount(0);
  await expect(items.locator("[data-item-id]")).toHaveText(["OM-1", "OM-2", "OM-3", "OM-4", "OM-5", "OM-6", "OM-7", "OM-8"]);
  const steps = page.getByRole("region", { name: "Owner steps and decisions" });
  await expect(steps).toContainText("SHARE_SECRET");
  await expect(steps).toContainText("approve the sharing scope");
  await expect(steps.locator('[data-done="true"]')).toContainText("create the storage bucket");

  // A queued roadmap opens the same way, with its start condition.
  await page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "example-org/omicron-app" }).click();
  // The project page has replaced the roadmap view before its tab is clicked, so the load the tab waits for is its own.
  await expect(page).toHaveURL(/\/projects\/example-org\/omicron-app$/);
  await openTab(page, "roadmaps");
  await page.getByRole("link", { name: "Omicron v2" }).click();
  await expect(page).toHaveURL(/\/roadmaps\/omicron-v2$/, { timeout: OPEN_FROM_FORGE_MS });
  await expect(page.getByRole("heading", { name: "Omicron v2", level: 1 })).toBeVisible({ timeout: OPEN_FROM_FORGE_MS });
  await expect(page.getByRole("region", { name: "Overview" })).toContainText("after omicron-v1 is released");
  await expect(page.getByRole("list", { name: "Roadmap items, in roadmap order" }).locator(":scope > li")).toHaveCount(2);
  // The progress sits on the overview's header row.
  await expect(page.getByRole("region", { name: "Overview" }).locator("[data-overview-progress]")).toContainText("0 of 5 done");
  // A messy item reads cleanly: the owner step apart, the change once, no HTML comments.
  const team = shown(page.locator('[data-item="OV-1"]'));
  await expect(team.locator("[data-owner-step-badge]")).toHaveText("Owner step");
  await expect(team.locator("[data-outcome]")).not.toContainText("TEAM_INVITE_SECRET");
  await team.getByText("shared notes per team").click();
  await expect(team.locator("[data-owner-step]")).toContainText("TEAM_INVITE_SECRET");
  const details = team.getByRole("table", { name: "Details of OV-1" });
  await expect(details).toContainText("P1");
  await expect(details).toContainText("omicron-ov-1");
  await expect(team.getByText("omicron-ov-1")).toHaveCount(1);
  await expect(team.locator('[data-field="Depends on"]')).toHaveCount(0);
  await expect(team.locator('[data-field="Feedback"]')).toContainText('"zespoly widza notatki"');
  await expect(team).not.toContainText("<!--");
});

test("a roadmap whose file cannot be read shows the state's items and says why", async ({ page }) => {
  await signIn(page, "/projects/example-org/pi-app?tab=roadmaps");
  await page.getByRole("region", { name: "Active roadmap" }).getByRole("link", { name: "Open the roadmap" }).click();
  const notice = shown(page.locator("[data-fallback]"));
  await expect(notice).toContainText("The roadmap file could not be read", { timeout: OPEN_FROM_FORGE_MS });
  await expect(notice).toContainText("does not find the file");
  await expect(page.getByRole("list", { name: "Roadmap items, in roadmap order" })).toContainText("AL-1");
});

test("an unknown roadmap is not found", async ({ page }) => {
  await signIn(page, "/projects/example-org/omicron-app");
  const response = await page.goto("/projects/example-org/omicron-app/roadmaps/nope");
  expect(response?.status()).toBe(404);
});

test.describe("on a 390 px phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the project page fits without horizontal scroll", async ({ page }) => {
    await signIn(page, "/projects/example-org/omicron-app");
    await expect(page.getByRole("heading", { name: "example-org/omicron-app", level: 1 })).toBeVisible();
    await expectNoSidewaysScroll(page);
    // The tabs are touch-sized on a phone.
    for (const key of ["waiting", "roadmaps", "changes"]) {
      await expectLayout([tab(page, key)], ([box]) => {
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.width).toBeGreaterThanOrEqual(44);
      });
    }
  });

  test("the roadmap view fits without horizontal scroll", async ({ page }) => {
    await signIn(page, "/projects/example-org/omicron-app/roadmaps/omicron-v1");
    await expect(page.getByRole("heading", { name: "Omicron v1", level: 1 })).toBeVisible({ timeout: OPEN_FROM_FORGE_MS });
    await shown(page.locator('[data-item="OM-4"]')).getByText("Search across notes").click();
    await expectNoSidewaysScroll(page);
  });
});
