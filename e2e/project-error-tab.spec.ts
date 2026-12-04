import type { APIRequestContext, Page } from "@playwright/test";
import { authMessages } from "@softure-ai/auth";
import { submitLogin } from "@softure-ai/testing/playwright";
import { expect, shown, test } from "./test.ts";
import { captureEvidence } from "./capture-evidence.ts";
import { addRoutine } from "./add-routine.ts";
import { expectTouchTarget } from "./expect-touch-target.ts";
import { FAKE_FORGE_PORT, OWNER_EMAIL, OWNER_PASSWORD, FAKE_FORGE_ORIGIN } from "./fixtures.ts";
import { holdScanRefresh } from "./hold-scan-refresh.ts";
import { readBoxesTogether } from "./read-boxes-together.ts";
import { scanUntilSettled } from "./scan-until-settled.ts";
import { submitRepository } from "./submit-repository.ts";
import { expectNoSidewaysScroll } from "./expect-layout.ts";
import { expectOutboundLinks } from "./expect-outbound-links.ts";

// RP-1: a broken project's page opens on its Error tab, first in the tab bar, naming each reason with its evidence; a
// healthy project has no Error tab and opens on Waiting. RP-2: the tab's one primary action asks the project to fix
// itself with one cockpit issue, fires its routines, and then links that issue. Shares the database with the other specs: it watches
// repositories no other spec uses and looks only at their pages.
test.describe.configure({ mode: "serial" });

const BROKEN = "example-org/error-tab-app";
const HEALTHY = "example-org/error-tab-healthy-app";
const RUN_URL = `${FAKE_FORGE_ORIGIN}/runs/ci-2026-11-24T10:00:00Z`;
const DOCTOR_URL = `${FAKE_FORGE_ORIGIN}/checks/131`;
const WIDTHS = [
  { width: 1280, height: 900 },
  { width: 390, height: 844 },
] as const;

function tabBar(page: Page) {
  return page.getByRole("navigation", { name: "Sections of this project" });
}

test("a broken project opens on its Error tab with every reason's evidence; a healthy one opens on Waiting", async ({ page }) => {
  await page.goto("/settings");
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
  for (const name of [BROKEN, HEALTHY]) {
    await submitRepository(page, name);
    await expect(page.getByRole("status").first()).toContainText(`${name} is now watched.`);
  }
  await scanUntilSettled(page, [BROKEN, HEALTHY]);
  await holdScanRefresh(page);

  for (const size of WIDTHS) {
    await page.setViewportSize(size);
    await page.goto(`/projects/${BROKEN}`);
    await expect(page.getByRole("heading", { name: BROKEN, level: 1 })).toBeVisible();
    const tabs = tabBar(page).locator("[data-tab]");
    await expect(tabs.first()).toHaveAttribute("data-tab", "error");
    await expect(tabBar(page).locator('[data-tab="error"]')).toHaveAttribute("aria-current", "page");
    await expect(tabBar(page).locator('[data-tab="error"] [data-slot="tab-bar-count"]')).toHaveText("2");

    const card = page.getByRole("region", { name: "Broken" });
    const reasons = card.getByRole("list", { name: "Why this project is broken" }).getByRole("listitem");
    await expect(reasons).toHaveCount(2);
    const ci = card.locator('[data-broken-reason="ci_failed"]');
    await expect(ci).toContainText("The last CI run on its main branch failed.");
    await expect(ci.getByRole("link", { name: "Open the failed run" })).toHaveAttribute("href", RUN_URL);
    const doctor = card.locator('[data-broken-reason="doctor_failing"]');
    await expect(doctor).toContainText("Its context doctor fails on the main branch.");
    await expect(doctor.getByRole("link", { name: "Open the doctor job" })).toHaveAttribute("href", DOCTOR_URL);
    await expectOutboundLinks(page, 2);
    // Nothing else of the page leaks into the Error tab.
    await expect(page.getByRole("region", { name: "Waiting for you" })).toHaveCount(0);

    await page.goto(`/projects/${HEALTHY}`);
    await expect(page.getByRole("heading", { name: HEALTHY, level: 1 })).toBeVisible();
    await expect(tabBar(page).locator('[data-tab="error"]')).toHaveCount(0);
    await expect(tabBar(page).locator('[data-tab="waiting"]')).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("region", { name: "Waiting for you" })).toBeVisible();
  }

  // A named tab of a broken project still opens that tab.
  await page.goto(`/projects/${BROKEN}?tab=waiting`);
  await expect(tabBar(page).locator('[data-tab="waiting"]')).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("region", { name: "Broken" })).toHaveCount(0);

  await page.goto(`/projects/${BROKEN}`);
  await expect(page.getByRole("region", { name: "Broken" })).toBeVisible();
  await captureEvidence(page, { name: "01-error-tab", target: (current) => shown(current.locator("main")) });
});

async function listIssues(request: APIRequestContext, fullName = BROKEN) {
  const answer = await request.get(`http://127.0.0.1:${String(FAKE_FORGE_PORT)}/__issues/${fullName}`);
  return (await answer.json()) as { title: string; body: string; labels: string[] }[];
}

const REPAIR_TITLE = "COCKPIT command: repair the project (CI failed, doctor failing)";

test("one press, after a confirmation, asks the broken project to fix itself once, fires its routine and links the issue", async ({ page, request }) => {
  await page.goto(`/projects/${BROKEN}?tab=routines`);
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
  await addRoutine(page, BROKEN, "trig_e2e_error_tab_app");
  await holdScanRefresh(page);

  await page.goto(`/projects/${BROKEN}`);
  const card = page.getByRole("region", { name: "Broken" });
  const button = card.getByRole("button", { name: "Ask the project to fix it" });
  await expect(button).toBeVisible();
  // The card's one primary action: at the top right of the card on a wide screen.
  const title = card.getByRole("heading", { name: "Broken", level: 2 });
  await expect
    .poll(async () => {
      const [buttonBox, titleBox] = await readBoxesTogether([button, title]);
      return buttonBox !== undefined && titleBox !== undefined && buttonBox.x > titleBox.x + titleBox.width && buttonBox.y < titleBox.y + titleBox.height;
    })
    .toBe(true);
  await captureEvidence(page, { name: "02-repair-button", target: (current) => current.getByRole("region", { name: "Broken" }) });

  await button.click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText(`Ask ${BROKEN} to fix itself?`);
  await expect(dialog).toContainText(`COCKPIT creates one cockpit issue in ${BROKEN}`);
  // Cancel sends nothing.
  await dialog.getByRole("button", { name: "Cancel" }).click();
  expect(await listIssues(request)).toEqual([]);

  await button.click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Send" }).click();
  await expect(card.getByRole("link", { name: "Repair asked · issue #1" })).toBeVisible();

  const issues = await listIssues(request);
  expect(issues).toHaveLength(1);
  expect(issues[0]?.labels).toEqual(["cockpit"]);
  expect(issues[0]?.title).toBe(REPAIR_TITLE);
  expect(issues[0]?.body).toContain(`<${RUN_URL}>`);
  expect(issues[0]?.body).toContain(`<${DOCTOR_URL}>`);
  expect(issues[0]?.body).toContain('<!-- cockpit-repair: {"reasons":["ci_failed","doctor_failing"]} -->');

  // After a reload the card links the open issue, and no button invites a second one.
  await page.reload();
  await expect(card.getByRole("link", { name: "Repair already asked · issue #1" })).toBeVisible();
  await expect(card.getByRole("button", { name: "Ask the project to fix it" })).toHaveCount(0);
  await captureEvidence(page, { name: "03-repair-asked", target: (current) => current.getByRole("region", { name: "Broken" }) });

  // The routine was fired for the issue, as after any new cockpit issue (CT-10).
  await page.goto(`/projects/${BROKEN}?tab=routines`);
  const fired = shown(page.locator("[data-fired-issues]")).getByRole("listitem");
  await expect(fired).toHaveCount(1);
  await expect(fired.getByRole("link", { name: `#1 ${REPAIR_TITLE}` })).toHaveCount(1);
  // The fire went through, so the row also links the session it started.
  await expect(fired.locator("[data-fire-session]")).toHaveAttribute("href", "https://claude.example.test/code/session");
  await expect(fired.locator("[data-fired-badge]")).toHaveAttribute("data-fired-badge", "fired");
  expect(await listIssues(request)).toHaveLength(1);
});

test.describe("on a 390 px phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the repair control sits under the card's title at full width, touch-sized, and nothing scrolls sideways", async ({ page }) => {
    await page.goto(`/projects/${BROKEN}`);
    await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
    const card = page.getByRole("region", { name: "Broken" });
    const link = card.getByRole("link", { name: "Repair already asked · issue #1" });
    await expectTouchTarget(link);
    const [linkBox, titleBox, descriptionBox] = await readBoxesTogether([
      link,
      card.getByRole("heading", { name: "Broken", level: 2 }),
      card.getByText("Why COCKPIT marks this project broken, with the evidence for each reason."),
    ]);
    expect(linkBox !== undefined && titleBox !== undefined && descriptionBox !== undefined).toBe(true);
    if (linkBox === undefined || titleBox === undefined || descriptionBox === undefined) return;
    // The title has its own row above its line, and the control comes under both, as wide as the card's text.
    expect(descriptionBox.y).toBeGreaterThanOrEqual(titleBox.y + titleBox.height - 1);
    expect(linkBox.y).toBeGreaterThanOrEqual(descriptionBox.y + descriptionBox.height);
    expect(Math.abs(linkBox.x - titleBox.x)).toBeLessThanOrEqual(2);
    expect(linkBox.width).toBeGreaterThanOrEqual(descriptionBox.width - 2);
    await expectNoSidewaysScroll(page);
  });
});

const INVALID = "example-org/error-tab-invalid-app";
const MISMATCHES = ['mode: Invalid option: expected one of "manual"|"autonomous"', "owner_queue: Invalid input: expected array, received string"];

test("an unreadable state names exactly which fields do not match the contract, on the tab and in the repair issue", async ({ page, request }) => {
  await page.goto("/settings");
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
  await submitRepository(page, INVALID);
  await expect(page.getByRole("status").first()).toContainText(`${INVALID} is now watched.`);
  await scanUntilSettled(page, [INVALID]);
  await holdScanRefresh(page);

  for (const size of WIDTHS) {
    await page.setViewportSize(size);
    await page.goto(`/projects/${INVALID}`);
    await expect(tabBar(page).locator('[data-tab="error"]')).toHaveAttribute("aria-current", "page");
    const row = page.getByRole("region", { name: "Broken" }).locator('[data-broken-reason="state_unreadable"]');
    await expect(row).toContainText("The last read failed: State invalid");
    await expect(row.getByRole("list", { name: "What does not match the contract" }).getByRole("listitem")).toHaveText(MISMATCHES);
    await expectNoSidewaysScroll(page);
  }
  await captureEvidence(page, { name: "04-state-detail", target: (current) => current.getByRole("region", { name: "Broken" }) });

  await page.getByRole("button", { name: "Ask the project to fix it" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Send" }).click();
  await expect(page.getByRole("link", { name: "Repair asked · issue #1" })).toBeVisible();
  const [issue] = await listIssues(request, INVALID);
  expect(issue?.body).toContain(["   - Does not match the contract:", ...MISMATCHES.map((mismatch) => `     - \`${mismatch}\``)].join("\n"));
});
