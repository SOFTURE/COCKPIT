import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import type { Locator, Page } from "@playwright/test";
import { authMessages } from "@softure-ai/auth";
import { submitLogin } from "@softure-ai/testing/playwright";
import { MCP_PATH } from "../cli/call-tool.ts";
import { expect, shown, test } from "./test.ts";
import { callTool } from "./call-mcp-tool.ts";
import { captureEvidence } from "./capture-evidence.ts";
import { inboxEntryRows } from "./entry-rows.ts";
import { expectFoldListRow, openFoldListRow } from "./expect-fold-list-row.ts";
import { expectLayout, expectNoSidewaysScroll } from "./expect-layout.ts";
import { expectTouchTarget } from "./expect-touch-target.ts";
import { OWNER_EMAIL, OWNER_PASSWORD, TO_RELEASE_REPOSITORIES } from "./fixtures.ts";
import { runCockpit, startEdge } from "./run-cockpit.ts";
import { scanUntilSettled } from "./scan-until-settled.ts";
import { submitRepository } from "./submit-repository.ts";
import { waitForHydration } from "./wait-for-hydration.ts";
import { WORKER_SERVER } from "./worker-server.ts";

// RF-3: what waits for a release, on the Projects page, over MCP and in the terminal. The tabs count every watched
// project, so this file asks for a server and a database of its own: a worker-scoped option set here is never shared
// with another spec's worker.
test.use({ isolatedServer: { ...WORKER_SERVER } });
test.describe.configure({ mode: "serial" });

const { due: DUE, fresh: FRESH, auto: AUTO, never: NEVER } = TO_RELEASE_REPOSITORIES;
const NOTE = "5 changes wait for a release for 12 days";

async function signIn(page: Page, path: string) {
  await page.goto(path);
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
}

async function watch(page: Page, names: readonly string[]) {
  await signIn(page, "/settings");
  for (const name of names) {
    await submitRepository(page, name);
    await expect(page.getByRole("status").first()).toContainText(`${name} is now watched.`);
  }
  await scanUntilSettled(page, names);
}

function rowOf(page: Page, name: string): Locator {
  return shown(page.locator(`[data-project="${name}"]`));
}

function tab(page: Page, name: "All" | "To release"): Locator {
  return page.getByRole("navigation", { name: "Projects by release", exact: true }).getByRole("link", { name: new RegExp(`^${name} ?\\d+$`) });
}

/** The shown tab, both counts and exactly the listed projects. */
async function expectTab(page: Page, current: "All" | "To release", counts: { readonly all: number; readonly due: number }, projects: readonly string[]) {
  await expect(tab(page, current)).toHaveAttribute("aria-current", "page");
  await expect(tab(page, "All")).toHaveAccessibleName(new RegExp(`^All ?${String(counts.all)}$`));
  await expect(tab(page, "To release")).toHaveAccessibleName(new RegExp(`^To release ?${String(counts.due)}$`));
  await expect(shown(page.locator("[data-tab-panel] [data-project]"))).toHaveCount(projects.length);
  for (const name of projects) {
    await expect(rowOf(page, name)).toBeVisible();
  }
}

function inboxLink(page: Page): Locator {
  return page.getByRole("list", { name: "Main" }).getByRole("listitem").filter({ hasText: "Inbox" });
}

test("with no release due, To release says so in one sentence", async ({ page }) => {
  await watch(page, [FRESH, AUTO, NEVER]);

  await page.goto("/projects?view=release");
  await expectTab(page, "To release", { all: 3, due: 0 }, []);
  await expect(shown(page.getByText("No project needs a release right now.", { exact: true }))).toBeVisible();
  await expect(inboxLink(page)).toHaveText("Inbox");
  await captureEvidence(page, { name: "04-to-release-empty", target: (current) => shown(current.locator("main")) });
});

test("each project says whether its changes wait for a release", async ({ page }) => {
  await watch(page, [DUE]);
  await page.goto("/projects");
  await expectTab(page, "All", { all: 4, due: 1 }, [DUE, FRESH, AUTO, NEVER]);
  await captureEvidence(page, { name: "01-all", target: (current) => shown(current.locator("main")) });

  await expect(rowOf(page, DUE).locator("[data-unreleased]")).toHaveText(NOTE);
  await expect(rowOf(page, FRESH).locator("[data-unreleased]")).toHaveText("1 change waits for a release for 1 day");
  await expect(rowOf(page, AUTO).locator("[data-unreleased]")).toHaveCount(0);
  await expect(rowOf(page, NEVER).locator("[data-unreleased]")).toHaveCount(0);
  for (const [name, state, text] of [
    [DUE, "due", "To release"],
    [FRESH, "released", "Released"],
    [AUTO, "auto-deploy", "Auto-deploy"],
    [NEVER, "none", "No release"],
  ] as const) {
    const badge = rowOf(page, name).locator("[data-release]");
    await expect(badge).toHaveAttribute("data-release", state);
    await expect(badge).toHaveText(text);
  }

  const details = await openFoldListRow(rowOf(page, DUE));
  await expect(details.locator('[data-detail="last-deploy"] td')).toHaveText(/^\w{3} \d+, \d{4}, .+ · Deploy passed$/);
  await expect(details.locator('[data-detail="unreleased"] td')).toHaveText("Pull requests: 3, roadmap items: 2");
  await expect(details.locator("[data-unreleased-package]")).toHaveText(["@softure-ai/auth 0.2.22 → 0.2.23", "@softure-ai/observability-instrumentation 0.3.0 → 0.4.0"]);
  await expect(details.locator('[data-detail="release-due"] td')).toHaveText("Security fixes wait, SOFTURE packages were bumped");
  await expect((await openFoldListRow(rowOf(page, AUTO))).locator('[data-detail="unreleased"] td')).toHaveText("Every merge deploys by itself");
  await expect((await openFoldListRow(rowOf(page, NEVER))).locator('[data-detail="last-deploy"] td')).toHaveText("None known");

  // The project's own page says the same sentence.
  await page.goto(`/projects/${DUE}`);
  await expect(shown(page.locator("[data-unreleased]"))).toHaveText(NOTE);
  // A release worth ordering is information: no entry to answer, and no count on the sidebar.
  await page.goto("/inbox");
  await expect(shown(page.getByRole("heading", { level: 1, name: "Inbox" }))).toBeVisible();
  await expect(inboxEntryRows(page)).toHaveCount(0);
  await expect(inboxLink(page)).toHaveText("Inbox");
});

test("To release lists only the due project, stays after a reload and answers the keyboard", async ({ page }) => {
  await signIn(page, "/projects");
  await waitForHydration(tab(page, "To release"));
  await tab(page, "To release").click();
  await expect(page).toHaveURL(/\/projects\?view=release$/);
  await expectTab(page, "To release", { all: 4, due: 1 }, [DUE]);
  await page.reload();
  await expectTab(page, "To release", { all: 4, due: 1 }, [DUE]);
  await captureEvidence(page, { name: "02-to-release", target: (current) => shown(current.locator("main")) });
  await captureEvidence(page, {
    name: "03-due-row-opened",
    target: (current) => rowOf(current, DUE),
    prepare: async (current) => {
      await openFoldListRow(rowOf(current, DUE));
    },
  });

  await page.goto("/projects?view=soon");
  await expectTab(page, "All", { all: 4, due: 1 }, [DUE, FRESH, AUTO, NEVER]);

  await waitForHydration(tab(page, "All"));
  await tab(page, "All").focus();
  await page.keyboard.press("Tab");
  await expect(tab(page, "To release")).toBeFocused();
  await page.keyboard.press("Enter");
  await expectTab(page, "To release", { all: 4, due: 1 }, [DUE]);
});

test.describe("beside the screen", () => {
  let edge: Server;

  test.beforeAll(async ({ appServer }) => {
    if (appServer === null) throw new Error("to-release.spec: the CLI runs against the worker's own server (isolatedServer)");
    edge = await startEdge(`${appServer.baseURL}${MCP_PATH}`);
  });

  test.afterAll(async () => {
    await new Promise((resolve) => edge.close(resolve));
  });

  test("an assistant and the terminal get the values the screen shows", async ({ page, request }) => {
    await signIn(page, "/account/mcp");
    await shown(page.getByLabel("Name", { exact: true })).fill("Release reader");
    await page.getByRole("button", { name: "Create token" }).click();
    await expect(shown(page.getByText("This token can only read."))).toBeVisible();
    const token = /sftmcp_[A-Za-z0-9_-]+/.exec(await page.content())?.[0] ?? "";
    expect(token).not.toBe("");

    type Project = Readonly<Record<string, unknown>>;
    interface Overview {
      readonly groups: readonly { readonly projects: readonly Project[] }[];
    }
    const pick = (overview: Overview, name: string) => {
      const found = overview.groups.flatMap((group) => group.projects).find((project) => project.project === name);
      if (found === undefined) throw new Error(`to-release.spec: the answer has no ${name}`);
      return found;
    };
    const overview = (await callTool(request, token, "get_overview")) as Overview;
    const expected = {
      release: { version: "v2.0.0", lastDeployAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/) as unknown },
      unreleased: {
        prs: 3,
        isLowerBound: false,
        items: 2,
        isItemsLowerBound: false,
        packages: [
          { name: "@softure-ai/auth", released: "0.2.22", current: "0.2.23" },
          { name: "@softure-ai/observability-instrumentation", released: "0.3.0", current: "0.4.0" },
        ],
        daysSinceRelease: 12,
      },
      autoDeploy: false,
      releaseDue: true,
      releaseDueReasons: ["security_fixes", "softure_packages"],
    };
    expect(pick(overview, DUE)).toMatchObject(expected);
    expect(pick(overview, FRESH)).toMatchObject({ release: { lastDeployAt: null }, unreleased: { prs: 1, items: 0, packages: [], daysSinceRelease: 1 }, autoDeploy: false, releaseDue: false, releaseDueReasons: [] });
    expect(pick(overview, AUTO)).toMatchObject({ release: null, unreleased: null, autoDeploy: true, releaseDue: false });
    expect(pick(overview, NEVER)).toMatchObject({ release: null, unreleased: null, autoDeploy: false, releaseDue: false });
    expect(await callTool(request, token, "get_project", { project: DUE })).toMatchObject({ project: expected });

    const env = { COCKPIT_URL: `http://127.0.0.1:${String((edge.address() as AddressInfo).port)}`, COCKPIT_TOKEN: token };
    const [json, text] = await Promise.all([runCockpit(["overview", "--json"], env), runCockpit(["project", DUE], env)]);
    expect({ code: json.code, stderr: json.stderr }).toEqual({ code: 0, stderr: "" });
    const terminal = JSON.parse(json.stdout) as Overview;
    for (const name of Object.values(TO_RELEASE_REPOSITORIES)) {
      // The terminal's schema leaves out what it does not print; every value it keeps is the assistant's.
      expect(pick(overview, name)).toMatchObject(pick(terminal, name));
    }
    expect(pick(terminal, DUE)).toMatchObject(expected);
    expect(text.stdout).toContain(`${NOTE} · To release`);

    await page.goto("/projects");
    await expect(rowOf(page, DUE).locator("[data-unreleased]")).toHaveText(NOTE);
  });
});

test("at 1280 px the tabs stand over the last scan and the row keeps its columns", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, "/projects");
  await expectLayout([tab(page, "All"), tab(page, "To release"), shown(page.getByText(/^Last scan finished/)), rowOf(page, DUE)], ([all, release, lastScan, row]) => {
    expect(Math.abs(all.y - release.y)).toBeLessThanOrEqual(1);
    expect(lastScan.y).toBeGreaterThanOrEqual(all.y + all.height);
    expect(row.y).toBeGreaterThanOrEqual(lastScan.y + lastScan.height);
  });
  await waitForHydration(rowOf(page, DUE).locator("[data-row-badges]"));
  await expectFoldListRow(page, rowOf(page, DUE), { name: DUE, href: `/projects/${DUE}` });
  await expectNoSidewaysScroll(page);
});

test.describe("on a 390 px phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the tabs are touch targets, the note wraps under the name and long package names stay in their cell", async ({ page }) => {
    await signIn(page, "/projects?view=release");
    await expectTouchTarget(tab(page, "All"));
    await expectTouchTarget(tab(page, "To release"));
    const row = rowOf(page, DUE);
    await expectLayout([row, row.getByRole("link", { name: DUE, exact: true }), row.locator("[data-unreleased]"), row.locator("[data-slot=fold-row-status]")], ([box, name, note, status]) => {
      expect(note.y).toBeGreaterThanOrEqual(name.y + name.height - 1);
      expect(note.x + note.width).toBeLessThanOrEqual(box.x + box.width + 1);
      expect(status.x + status.width).toBeLessThanOrEqual(box.x + box.width + 1);
    });
    const details = await openFoldListRow(row);
    const packages = details.locator('[data-detail="unreleased-packages"]');
    await expectLayout([packages, packages.locator("[data-unreleased-package]").last()], ([cell, line]) => {
      expect(line.x + line.width).toBeLessThanOrEqual(cell.x + cell.width + 1);
    });
    await expectNoSidewaysScroll(page);
  });
});
