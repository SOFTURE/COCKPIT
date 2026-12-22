import type { Locator, Page } from "@playwright/test";
import { authMessages } from "@softure-ai/auth";
import { submitLogin } from "@softure-ai/testing/playwright";
import { callTool } from "./call-mcp-tool.ts";
import { openFoldListRow } from "./expect-fold-list-row.ts";
import { OWNER_EMAIL, OWNER_PASSWORD, TO_RELEASE_REPOSITORIES } from "./fixtures.ts";
import { scanUntilSettled } from "./scan-until-settled.ts";
import { expect, shown, test } from "./test.ts";
import { UPGRADED_SERVER } from "./worker-server.ts";

// RF-4: the day production is upgraded. The database holds what the previous version stored, without the facts a
// release is due by, so the pages say they do not know until the first scan fills them. The server also runs with
// RELEASE_DUE_DAYS=1, so the project released a day and a half ago is due, which seven days would not make it.
test.use({ isolatedServer: UPGRADED_SERVER });
test.describe.configure({ mode: "serial" });

const { due: DUE, fresh: FRESH, auto: AUTO } = TO_RELEASE_REPOSITORIES;
const PROJECTS = [DUE, FRESH, AUTO] as const;
/** A check by this run's scan, never the seeded one of January 2026. */
const CHECKED_SINCE_THE_UPGRADE = /Checked (?!Jan 15, 2026)\w{3} \d+, \d{4}/;

type Project = Readonly<Record<string, unknown>>;

let token = "";

async function signIn(page: Page, path: string) {
  await page.goto(path);
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
}

function rowOf(page: Page, name: string): Locator {
  return shown(page.locator(`[data-project="${name}"]`));
}

function toReleaseTab(page: Page): Locator {
  return page.getByRole("navigation", { name: "Projects by release", exact: true }).getByRole("link", { name: /^To release ?\d+$/ });
}

test("before the first scan every page opens and says the release facts are unknown", async ({ page, request }) => {
  await signIn(page, "/projects");
  await expect(shown(page.locator("[data-tab-panel] [data-project]"))).toHaveCount(PROJECTS.length);
  await expect(toReleaseTab(page)).toHaveAccessibleName(/^To release ?0$/);
  await expect(shown(page.locator("[data-unreleased]"))).toHaveCount(0);
  for (const name of PROJECTS) {
    const details = await openFoldListRow(rowOf(page, name));
    await expect(details.locator('[data-detail="last-deploy"] td')).toHaveText("Unknown");
    await expect(details.locator('[data-detail="unreleased"] td')).toHaveText("Unknown");
    await expect(details.locator('[data-detail="release-due"]')).toHaveCount(0);
  }

  await page.goto(`/projects/${DUE}`);
  await expect(shown(page.getByRole("heading", { level: 1 }))).toBeVisible();
  await expect(shown(page.locator("[data-unreleased]"))).toHaveCount(0);

  await page.goto("/account/mcp");
  await shown(page.getByLabel("Name", { exact: true })).fill("Upgrade reader");
  await page.getByRole("button", { name: "Create token" }).click();
  await expect(shown(page.getByText("This token can only read."))).toBeVisible();
  token = /sftmcp_[A-Za-z0-9_-]+/.exec(await page.content())?.[0] ?? "";
  expect(token).not.toBe("");
  for (const name of PROJECTS) {
    const { project } = (await callTool(request, token, "get_project", { project: name })) as { readonly project: Project };
    expect(project).toMatchObject({ project: name, unreleased: null, autoDeploy: null, releaseDue: false, releaseDueReasons: [] });
  }
});

test("the first scan fills the facts, and a release is due after the configured day", async ({ page, request }) => {
  await signIn(page, "/scan-status");
  await scanUntilSettled(page, Object.fromEntries(PROJECTS.map((name) => [name, CHECKED_SINCE_THE_UPGRADE])));

  await page.goto("/projects?view=release");
  await expect(toReleaseTab(page)).toHaveAccessibleName(/^To release ?2$/);
  await expect(shown(page.locator("[data-tab-panel] [data-project]"))).toHaveCount(2);
  await expect(rowOf(page, DUE).locator("[data-unreleased]")).toHaveText("5 changes wait for a release for 12 days");
  await expect(rowOf(page, FRESH).locator("[data-unreleased]")).toHaveText("1 change waits for a release for 1 day");
  await expect(rowOf(page, FRESH).locator("[data-release]")).toHaveAttribute("data-release", "due");
  const details = await openFoldListRow(rowOf(page, FRESH));
  await expect(details.locator('[data-detail="release-due"] td')).toHaveText("The changes have waited long enough");

  for (const [name, facts] of [
    [DUE, { autoDeploy: false, releaseDue: true, releaseDueReasons: ["security_fixes", "softure_packages"] }],
    [FRESH, { unreleased: { prs: 1, daysSinceRelease: 1 }, autoDeploy: false, releaseDue: true, releaseDueReasons: [] }],
    [AUTO, { unreleased: null, autoDeploy: true, releaseDue: false }],
  ] as const) {
    expect(await callTool(request, token, "get_project", { project: name })).toMatchObject({ project: facts });
  }
});
