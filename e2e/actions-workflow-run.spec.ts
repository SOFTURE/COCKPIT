// Actions (moved out of Broadcast, 2026-12-01): its own page in the sidebar right under Broadcast, with a Run tab and a
// Runs tab; Broadcast keeps messages only, and an old `/broadcast/<id>` link of a run lands on `/actions/<id>`.
// WD-1: a workflow run dispatches the picked workflow once in every picked project, through the
// forge, with no issue; a project that turns the dispatch down shows the HTTP status with a Retry. WD-2: only workflows
// that take `workflow_dispatch` are offered, with one typed field per declared input, sent only where declared. WD-3:
// each dispatch shows the run it started, refreshed by the scan: running, then its conclusion once the run finished.
import type { APIRequestContext, Page } from "@playwright/test";
import { authMessages } from "@softure-ai/auth";
import { submitLogin } from "@softure-ai/testing/playwright";
import { expect, shown, test } from "./test.ts";
import { captureEvidence } from "./capture-evidence.ts";
import { expectResultBadge } from "./expect-result-badge.ts";
import { expectSendRowLayout } from "./expect-send-row.ts";
import { expectTouchTarget } from "./expect-touch-target.ts";
import { FAKE_FORGE_PORT, OWNER_EMAIL, OWNER_PASSWORD } from "./fixtures.ts";
import { openFromSidebar } from "./open-from-sidebar.ts";
import { pressScanNow } from "./press-scan-now.ts";
import { submitRepository } from "./submit-repository.ts";
import { waitForHydration } from "./wait-for-hydration.ts";
import { expectLayout, expectNoSidewaysScroll } from "./expect-layout.ts";

// Shares the database with the other specs: it watches repositories no other spec uses, and sends only to them.
test.describe.configure({ mode: "serial" });

const OWN_PROJECTS = ["example-org/relay-app", "example-org/relay-web", "example-org/relay-docs"] as const;
const TITLE = "Weekly quality review";

async function signIn(page: Page, path: string) {
  await page.goto(path);
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
}

async function dispatches(request: APIRequestContext, fullName: string) {
  const answer = await request.get(`http://127.0.0.1:${String(FAKE_FORGE_PORT)}/__dispatches/${fullName}`);
  return (await answer.json()) as { workflow: string; ref: string; inputs: Record<string, string> }[];
}

async function createdIssues(request: APIRequestContext, fullName: string) {
  const answer = await request.get(`http://127.0.0.1:${String(FAKE_FORGE_PORT)}/__issues/${fullName}`);
  return (await answer.json()) as unknown[];
}

function projectRow(page: Page, fullName: string) {
  return page.getByRole("list", { name: "Projects this workflow ran in" }).getByRole("listitem").filter({ hasText: fullName });
}

/** Presses Scan now until the broadcast's page shows what `check` expects; other specs' scans may run meanwhile. */
async function scanUntil(page: Page, path: string, check: () => Promise<void>) {
  test.info().setTimeout(test.info().timeout + 60_000);
  await expect(async () => {
    await page.goto("/scan-status");
    await pressScanNow(page);
    await expect(async () => {
      await page.goto(path);
      await check();
    }).toPass({ intervals: [1_000], timeout: 15_000 });
  }).toPass({ intervals: [1_000], timeout: 60_000 });
}

/** Clears every pick and picks only this spec's projects; other specs may watch more repositories meanwhile. */
async function pickOwnProjects(page: Page) {
  const group = page.getByRole("group", { name: "Projects", exact: true });
  await group.getByRole("button", { name: "Clear all" }).click();
  for (const name of OWN_PROJECTS) {
    const box = group.getByRole("checkbox", { name, exact: true });
    await box.click();
    await expect(box).toBeChecked();
  }
}

/** Waits until the run form has read the projects' workflows. */
async function waitForWorkflows(page: Page) {
  const select = shown(page.locator("[data-broadcast-workflow-select]"));
  await waitForHydration(shown(page.getByLabel("Title")));
  await expect(select).toBeVisible();
}

let detailPath = "";

// The flow is split into serial tests, each signing in, so each stays well inside the 30 s budget under CI load.
test("the relay projects are watched", async ({ page }) => {
  await signIn(page, "/settings");
  for (const name of OWN_PROJECTS) {
    await submitRepository(page, name);
    await expect(page.getByRole("status").first()).toContainText(`${name} is now watched.`);
  }
});

test("a workflow run offers the runnable workflows with their typed inputs and sends once", async ({ page }) => {
  await signIn(page, "/inbox");
  await openFromSidebar(page, { link: "Actions", path: "/actions", heading: "Actions" });
  // The sidebar lists Actions right under Broadcast.
  const main = page.getByRole("list", { name: "Main" }).getByRole("link");
  await expect(main).toContainText(["Inbox", "Broadcast", "Actions", "Scheduled tasks"]);
  const tabs = page.getByRole("navigation", { name: "Action sections" });
  await expect(tabs.getByRole("link", { name: /^Run$/ })).toHaveAttribute("aria-current", "page");
  await expect(tabs.getByRole("link", { name: /^Runs/ })).toHaveAttribute("href", "/actions?tab=runs");
  await expect(shown(page.getByLabel("Message"))).toHaveCount(0);
  await waitForWorkflows(page);
  await shown(page.getByLabel("Title")).fill(TITLE);
  await pickOwnProjects(page);
  const send = page.getByRole("button", { name: "Run workflow" });
  // No workflow picked yet: nothing to send.
  await expect(send).toBeDisabled();

  // Only the workflows that take `workflow_dispatch` are offered: not the push-only deploy, not the lint file that does
  // not parse, which is named as not runnable instead.
  await expect(shown(page.locator("[data-broadcast-workflow-not-runnable]"))).toHaveText(
    "Not offered, its file could not be read or parsed: .github/workflows/lint.yml in example-org/relay-app.",
  );
  await shown(page.locator("[data-broadcast-workflow-select]")).click();
  await expect(page.getByRole("option")).toHaveText([/^Nightly · \.github\/workflows\/nightly\.yml · 1 of 3 projects$/, /^Quality review · \.github\/workflows\/quality\.yml · 3 of 3 projects$/]);
  // The nightly run exists in one of the three picked projects; the form says which ones cannot run it.
  await page.getByRole("option", { name: /Nightly/ }).click();
  await expect(shown(page.locator("[data-broadcast-workflow-missing]"))).toHaveText(
    "Cannot be run in: example-org/relay-docs, example-org/relay-web. These projects will fail unless you clear them.",
  );
  await expect(shown(page.locator("[data-workflow-input-fields]"))).toContainText("This workflow declares no inputs.");
  await shown(page.locator("[data-broadcast-workflow-select]")).click();
  await page.getByRole("option", { name: /Quality review · \.github\/workflows\/quality\.yml · 3 of 3 projects/ }).click();
  await expect(shown(page.locator("[data-broadcast-workflow-missing]"))).toHaveCount(0);

  // One typed field per input: the text pre-filled with its default, the choice empty and required, the boolean a
  // checkbox that relay-web does not declare.
  const scope = shown(page.locator("[data-workflow-input=scope]"));
  await expect(scope.locator('input[name="input.scope"]')).toHaveValue("all");
  await expect(scope).toContainText("What the review covers");
  const level = shown(page.locator("[data-workflow-input=level]"));
  await expect(level).toContainText("required");
  const dryRun = shown(page.locator("[data-workflow-input=dry_run]"));
  await expect(dryRun.locator("[data-workflow-input-missing]")).toHaveText("Not declared in example-org/relay-web: sent only where it is declared.");
  // A missing required input keeps the send off.
  await expect(send).toBeDisabled();
  await level.getByRole("combobox").click();
  await expect(page.getByRole("option")).toHaveText(["quick", "thorough"]);
  await page.getByRole("option", { name: "thorough" }).click();
  await dryRun.getByRole("checkbox").click();
  await expect(dryRun.getByRole("checkbox")).toBeChecked();
  await expect(send).toBeEnabled();
  await captureEvidence(page, { name: "01-compose", target: (current) => shown(current.locator("main")) });

  // A refused run keeps the picks, the workflow and its inputs, so running again reaches only the picked projects.
  const projects = page.getByRole("group", { name: "Projects", exact: true });
  const cleared = projects.getByRole("checkbox", { name: "example-org/relay-docs", exact: true });
  await cleared.click();
  await shown(page.getByLabel("Title")).fill("   ");
  await send.click();
  await expect(shown(page.locator("form")).getByRole("alert")).toBeVisible();
  await expect(send).toBeEnabled();
  await expect(cleared).not.toBeChecked();
  await expect(projects.getByText(/^2 of \d+ picked$/)).toBeVisible();
  await expect(shown(page.locator("[data-broadcast-workflow-select]"))).toContainText("Quality review");
  await expect(level.getByRole("combobox")).toHaveText("thorough");
  await expect(dryRun.getByRole("checkbox")).toBeChecked();
  await cleared.click();
  await shown(page.getByLabel("Title")).fill(TITLE);
  await send.click();
  await expect(page).toHaveURL(/\/actions\/[0-9a-f-]{36}$/);
  detailPath = new URL(page.url()).pathname;
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(TITLE);
  await expect(page.getByRole("list", { name: "Projects this workflow ran in" }).getByRole("listitem")).toHaveCount(OWN_PROJECTS.length);
  await expect(page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Actions" })).toHaveAttribute("href", "/actions");
  await expect(shown(page.locator("[data-broadcast-kind=workflow]"))).toHaveText("Run workflow · quality.yml");
  // The inputs are stored as jsonb, which keeps no order, so the page lists them by key.
  await expect(shown(page.locator("[data-workflow-inputs]"))).toHaveText("dry_run=truelevel=thoroughscope=all");
});

test("a workflow run dispatches the workflow once per project, with no issue, and a turned-down dispatch shows its status with a retry", async ({ page, request }) => {
  await signIn(page, detailPath);

  // Each project gets only the inputs its own file declares.
  const sentInputs: Record<string, Record<string, string>> = {
    "example-org/relay-app": { scope: "all", level: "thorough", dry_run: "true" },
    "example-org/relay-web": { scope: "all", level: "thorough" },
  };
  for (const name of ["example-org/relay-app", "example-org/relay-web"]) {
    const row = projectRow(page, name);
    await expectResultBadge(page, row, { attribute: ["data-send-state", "dispatched"], tone: "muted", word: "Dispatched" });
    await expect(row.locator("[data-send-dispatch]")).toContainText("Dispatched on main");
    await expect(row.getByRole("link", { name: "Open the run" })).toHaveAttribute("href", `http://127.0.0.1:${String(FAKE_FORGE_PORT)}/${name}/actions/runs/7000`);
    // The dispatch's answer named the run; the fake forge keeps it queued until the next test starts it, so a scan
    // another worker runs meanwhile reads it as queued too.
    await expectResultBadge(page, row, { attribute: ["data-dispatch-run", "queued"], tone: "muted", word: "Queued" });
    expect(await dispatches(request, name)).toEqual([{ workflow: "quality.yml", ref: "main", inputs: sentInputs[name], runId: 7000 }]);
    expect(await createdIssues(request, name)).toEqual([]);
  }
  const rejected = projectRow(page, "example-org/relay-docs");
  await expectResultBadge(page, rejected, { attribute: ["data-send-state", "failed"], tone: "danger", word: "Failed" });
  await expect(rejected).toContainText("The forge turned the dispatch down");
  await expect(rejected).toContainText("HTTP 422");
  await expectSendRowLayout(page, rejected, { inline: (actions) => actions.getByRole("button", { name: "Retry example-org/relay-docs" }), hasMenu: false });
  await captureEvidence(page, { name: "02-detail", target: (current) => shown(current.locator("main")) });

  // A retry dispatches again and fails again with the same status; the dispatched projects are left alone.
  await rejected.getByRole("button", { name: "Retry example-org/relay-docs" }).click();
  await expect(rejected).toContainText("HTTP 422");
  expect(await dispatches(request, "example-org/relay-app")).toHaveLength(1);
  await expect(rejected.locator("[data-dispatch-run]")).toHaveCount(0);
});

test("the scan shows each dispatch's run: running, then its conclusion once the run finished", async ({ page, request }) => {
  expect(detailPath).toMatch(/^\/actions\/[0-9a-f-]{36}$/);
  for (const name of ["example-org/relay-app", "example-org/relay-web"]) {
    const start = await request.post(`http://127.0.0.1:${String(FAKE_FORGE_PORT)}/__runs/${name}/7000`, { data: { status: "in_progress" } });
    expect(start.ok()).toBe(true);
  }
  await signIn(page, "/scan-status");
  await scanUntil(page, detailPath, async () => {
    for (const name of ["example-org/relay-app", "example-org/relay-web"]) {
      await expect(projectRow(page, name).locator("[data-dispatch-run]")).toHaveAttribute("data-dispatch-run", "running");
    }
  });
  for (const name of ["example-org/relay-app", "example-org/relay-web"]) {
    await expectResultBadge(page, projectRow(page, name), { attribute: ["data-dispatch-run", "running"], tone: "muted", word: "Running" });
  }
  await expect(shown(page.locator("main"))).toContainText("0 passed · 2 running · 1 failed.");

  const finish = await request.post(`http://127.0.0.1:${String(FAKE_FORGE_PORT)}/__runs/example-org/relay-app/7000`, { data: { conclusion: "failure" } });
  expect(finish.ok()).toBe(true);
  await scanUntil(page, detailPath, async () => {
    await expect(projectRow(page, "example-org/relay-app").locator("[data-dispatch-run]")).toHaveAttribute("data-dispatch-run", "failed");
  });
  const failedRun = projectRow(page, "example-org/relay-app");
  await expectResultBadge(page, failedRun, { attribute: ["data-dispatch-run", "failed"], tone: "danger", word: "Failed" });
  await expect(failedRun.getByRole("link", { name: "Open the run" })).toHaveAttribute("href", `http://127.0.0.1:${String(FAKE_FORGE_PORT)}/example-org/relay-app/actions/runs/7000`);
  await expectResultBadge(page, projectRow(page, "example-org/relay-web"), { attribute: ["data-dispatch-run", "running"], tone: "muted", word: "Running" });
  await captureEvidence(page, { name: "04-runs", target: (current) => shown(current.locator("main")) });
});

test("the Runs tab lists the run with its workflow and counts, and Broadcast shows neither the run nor a kind switch", async ({ page }) => {
  expect(detailPath).toMatch(/^\/actions\/[0-9a-f-]{36}$/);
  await signIn(page, "/actions?tab=runs");
  const row = page.getByRole("list", { name: "Workflow runs, newest first" }).getByRole("listitem").filter({ hasText: TITLE });
  await expect(row.locator("[data-broadcast-kind=workflow]")).toHaveText("Run workflow · quality.yml");
  // A run counts its runs: one failed run and one failed dispatch, one run still running.
  await expect(row).toContainText("0 passed · 1 running · 2 failed");
  await expect(row.getByRole("link", { name: TITLE })).toHaveAttribute("href", detailPath);
  await captureEvidence(page, { name: "03-list", target: () => row });

  await page.goto("/broadcast?tab=sent");
  await expect(page.getByRole("heading", { name: "Broadcast", level: 1 })).toBeVisible();
  await expect(shown(page.locator("main"))).not.toContainText(TITLE);
  await page.goto("/broadcast");
  await expect(shown(page.getByLabel("Message"))).toBeVisible();
  await expect(page.getByRole("tab", { name: "Run workflow" })).toHaveCount(0);
  await expect(shown(page.locator("[data-broadcast-kind-switch]"))).toHaveCount(0);
});

test("an old Broadcast link to a run lands on its Actions page", async ({ page }) => {
  expect(detailPath).toMatch(/^\/actions\/[0-9a-f-]{36}$/);
  const id = detailPath.slice("/actions/".length);
  await signIn(page, `/broadcast/${id}`);
  await expect(page).toHaveURL((url) => url.pathname === detailPath);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(TITLE);
});

test.describe("on a 390 px phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the workflow select and the typed inputs are touch-sized and nothing scrolls sideways", async ({ page }) => {
    await signIn(page, "/actions");
    await waitForWorkflows(page);
    for (const control of [page.getByRole("button", { name: "Run workflow" }), shown(page.locator("[data-broadcast-workflow-select]"))]) {
      await expectTouchTarget(control);
    }
    // A picked workflow's long label is cut inside the select, never widening the form past the screen.
    await pickOwnProjects(page);
    await shown(page.locator("[data-broadcast-workflow-select]")).click();
    await page.getByRole("option", { name: /Quality review · \.github\/workflows\/quality\.yml/ }).click();
    for (const control of [
      shown(page.locator('[data-workflow-input=scope] input[name="input.scope"]')),
      shown(page.locator("[data-workflow-input=level]")).getByRole("combobox"),
      shown(page.locator("[data-workflow-input=dry_run]")).locator("label"),
    ]) {
      await expectTouchTarget(control);
    }
    await expectLayout([shown(page.locator("form")).filter({ has: page.locator("[data-broadcast-workflow-select]") })], ([formBox]) => {
      expect(formBox.x + formBox.width).toBeLessThanOrEqual(390);
    });
    await expectNoSidewaysScroll(page);

    expect(detailPath).toMatch(/^\/actions\/[0-9a-f-]{36}$/);
    await page.goto(detailPath);
    await expectTouchTarget(page.getByRole("button", { name: "Retry example-org/relay-docs" }));
    await expectNoSidewaysScroll(page);
  });
});
