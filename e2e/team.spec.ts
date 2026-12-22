import type { Browser, Page } from "@playwright/test";
import { authMessages } from "@softure-ai/auth";
import { openPageAsNewClient, submitLogin } from "@softure-ai/testing/playwright";
import { expect, shown, test } from "./test.ts";
import { expectStateInRightColumn } from "./expect-row-state.ts";
import { inboxEntryRows } from "./entry-rows.ts";
import { FAKE_FORGE_PORT, OWNER_EMAIL, OWNER_PASSWORD, TEAMMATE_EMAIL, TEAMMATE_PASSWORD } from "./fixtures.ts";
import { submitRepository } from "./submit-repository.ts";
import { addRoutine } from "./add-routine.ts";
import { scanUntilSettled } from "./scan-until-settled.ts";
import { expectListEntryRows } from "./expect-list-entry-rows.ts";
import { closeEntry, openEntry, sendAnswer } from "./open-entry.ts";
import { expectNoSidewaysScroll } from "./expect-layout.ts";

// Teammates (FR-16). Shares the database with the other specs: it watches a repository no other spec uses and is the
// only spec that signs in as the teammate (and removes them at the end).
test.describe.configure({ mode: "serial" });

const REPOSITORY = "example-org/teamwork-app";
const ENTRY_TEXT = "Approve the teamwork-app onboarding copy";

async function signInAs(page: Page, path: string, email: string, password: string) {
  await page.goto(path);
  await submitLogin(page, { copy: authMessages.en, email, password });
}

/** A second visitor's page on the worker's server (`baseURL`, the test's fixture: the project sets none). */
async function openAs(browser: Browser, baseURL: string | undefined, path: string, email: string, password: string): Promise<Page> {
  const page = await openPageAsNewClient(browser, { baseURL });
  await signInAs(page, path, email, password);
  return page;
}

function entryRow(page: Page) {
  return inboxEntryRows(page).filter({ hasText: ENTRY_TEXT });
}

test("the owner sees the team, with no way to invite by mail", async ({ page }) => {
  await signInAs(page, "/settings", OWNER_EMAIL, OWNER_PASSWORD);
  await page.getByRole("link", { name: "Manage the team" }).click();
  await expect(page.getByRole("heading", { name: "Team", level: 1 })).toBeVisible();

  const members = page.getByRole("list", { name: "Team members" }).getByRole("listitem");
  await expect(members.filter({ hasText: OWNER_EMAIL })).toContainText("Admin");
  await expect(members.filter({ hasText: OWNER_EMAIL })).toContainText("You");
  await expectStateInRightColumn(page, members.filter({ hasText: OWNER_EMAIL }), "Admin");
  await expectListEntryRows(page, page.getByRole("list", { name: "Team members" }), "24-team");
  await expect(members.filter({ hasText: TEAMMATE_EMAIL })).not.toContainText("Admin");

  // COCKPIT sends no mail: the operator creates a teammate's account, so the screen holds the members only.
  const membersCard = page.getByRole("region", { name: /^Members/ });
  await expect(membersCard).toContainText("The operator adds a teammate by creating their account with create-account");
  await expect(page.getByRole("navigation", { name: "Team sections" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Send invitation" })).toHaveCount(0);
  await page.goto("/settings/team?tab=invite");
  await expect(page.getByRole("list", { name: "Team members" }).getByRole("listitem").filter({ hasText: OWNER_EMAIL })).toBeVisible();
  await expect(shown(page.getByLabel("Email"))).toHaveCount(0);
});

test("a teammate sees the same projects, answers an entry, and the issue and the inbox name them", async ({ browser, baseURL, page, request }) => {
  await signInAs(page, "/settings", OWNER_EMAIL, OWNER_PASSWORD);
  await submitRepository(page, REPOSITORY);
  await expect(page.getByRole("status").first()).toContainText(`${REPOSITORY} is now watched.`);
  await scanUntilSettled(page, [REPOSITORY]);

  const teammate = await openAs(browser, baseURL, "/inbox", TEAMMATE_EMAIL, TEAMMATE_PASSWORD);
  await expect(teammate.getByRole("list", { name: "No group", exact: true }).getByRole("link", { name: REPOSITORY })).toBeVisible();
  const row = entryRow(teammate);
  const dialog = await openEntry(row);
  await dialog.getByRole("group", { name: "Your answer" }).getByRole("button", { name: "Yes" }).click();
  await sendAnswer(dialog);
  await expect(dialog.getByRole("link", { name: "Yes · issue #1" })).toBeVisible();
  await closeEntry(dialog);
  await expect(row).toContainText(`by ${TEAMMATE_EMAIL}`);

  const created = await request.get(`http://127.0.0.1:${String(FAKE_FORGE_PORT)}/__issues/${REPOSITORY}`);
  const issues = (await created.json()) as { body: string }[];
  expect(issues).toHaveLength(1);
  expect(issues[0]?.body).toContain("**teammate** answers **Yes**");
  expect(issues[0]?.body).toContain("- Answered by: teammate");
  expect(issues[0]?.body).not.toContain(TEAMMATE_EMAIL);

  // The owner sees who answered too.
  await page.goto("/inbox");
  await expect(entryRow(page)).toContainText(`by ${TEAMMATE_EMAIL}`);

  // A project's routines are the owner's too (#307): the teammate sees the routine and its state, with no Add, switch
  // or row menu.
  await addRoutine(page, REPOSITORY, "trig_e2e_teamwork_app");
  await teammate.goto(`/projects/${REPOSITORY}?tab=routines`);
  const routines = shown(teammate.locator("[data-routines]"));
  await expect(routines.getByRole("listitem")).toHaveCount(1);
  await expect(routines.getByRole("listitem")).toContainText("Coordinator");
  await expect(routines.locator('[data-routine-enabled-state="true"]')).toHaveText("Enabled");
  await expect(routines.getByRole("switch")).toHaveCount(0);
  await expect(routines.getByRole("button", { name: "More actions for Coordinator" })).toHaveCount(0);
  await expect(teammate.getByRole("region", { name: "Routines" }).getByRole("button", { name: "Add routine" })).toHaveCount(0);

  // Running a workflow is the owner's too (#318): even asked for the Run tab, the teammate gets the Runs tab alone, with
  // no Run tab and no Run workflow button.
  await teammate.goto("/actions?tab=new");
  const actionTabs = teammate.getByRole("navigation", { name: "Action sections" });
  await expect(actionTabs.getByRole("link", { name: /^Runs/ })).toBeVisible();
  await expect(actionTabs.getByRole("link", { name: "Run", exact: true })).toHaveCount(0);
  await expect(teammate.getByRole("heading", { name: "Workflow runs" })).toBeVisible();
  await expect(teammate.getByRole("button", { name: "Run workflow" })).toHaveCount(0);

  // Team, the watched repositories and the groups are the owner's: a teammate gets "not found" on Team and Settings
  // offers none of them.
  await teammate.goto("/settings");
  await expect(teammate.getByRole("heading", { name: "Settings", level: 1 })).toBeVisible();
  await expect(teammate.getByRole("link", { name: "Manage the team" })).toHaveCount(0);
  await expect(teammate.getByRole("heading", { name: "Watched repositories" })).toHaveCount(0);
  await expect(teammate.getByRole("heading", { name: "Project groups" })).toHaveCount(0);
  await teammate.goto(`/projects/${REPOSITORY}?tab=settings`);
  const sections = teammate.getByRole("navigation", { name: "Sections of this project" });
  await expect(sections.locator('[data-tab="waiting"]')).toHaveAttribute("aria-current", "page");
  await expect(sections.locator('[data-tab="settings"]')).toHaveCount(0);
  await expect(teammate.getByRole("combobox", { name: "Group" })).toHaveCount(0);
  const response = await teammate.goto("/settings/team");
  expect(response?.status()).toBe(404);
  await teammate.context().close();
});

test("the owner removes the teammate, whose next request lands on the login page, and their answer keeps their name", async ({ browser, baseURL, page }) => {
  const teammate = await openAs(browser, baseURL, "/inbox", TEAMMATE_EMAIL, TEAMMATE_PASSWORD);
  await expect(teammate.getByRole("heading", { name: "Inbox", level: 1 })).toBeVisible();

  await signInAs(page, "/settings/team", OWNER_EMAIL, OWNER_PASSWORD);
  const member = page.getByRole("list", { name: "Team members" }).getByRole("listitem").filter({ hasText: TEAMMATE_EMAIL });
  // Cancel closes the confirmation dialog and keeps the teammate.
  await member.getByRole("button", { name: `Remove ${TEAMMATE_EMAIL}` }).click();
  const confirm = page.getByRole("alertdialog", { name: `Remove ${TEAMMATE_EMAIL} from the team?` });
  await expect(confirm).toContainText("Their account and sessions end at once and their scheduled tasks are paused; their answers keep their name.");
  await confirm.getByRole("button", { name: "Cancel" }).click();
  await expect(confirm).toHaveCount(0);
  await expect(member).toHaveCount(1);

  await member.getByRole("button", { name: `Remove ${TEAMMATE_EMAIL}` }).click();
  await confirm.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(shown(page.getByText("The teammate was removed from the team."))).toBeVisible();
  await expect(page.getByRole("list", { name: "Team members" }).getByRole("listitem").filter({ hasText: TEAMMATE_EMAIL })).toHaveCount(0);

  await teammate.reload();
  await expect(teammate).toHaveURL(/\/login/);
  await teammate.context().close();

  await page.goto("/inbox");
  await expect(entryRow(page)).toContainText(`by ${TEAMMATE_EMAIL}`);
});

test.describe("on a 390 px phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the team screen fits without horizontal scroll", async ({ page }) => {
    await signInAs(page, "/settings/team", OWNER_EMAIL, OWNER_PASSWORD);
    await expect(page.getByRole("heading", { name: "Team", level: 1 })).toBeVisible();
    await expectNoSidewaysScroll(page);
  });
});
