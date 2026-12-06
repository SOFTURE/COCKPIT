import type { Locator, Page } from "@playwright/test";
import { authMessages } from "@softure-ai/auth";
import { submitLogin } from "@softure-ai/testing/playwright";
import { expect, shown, test } from "./test.ts";
import { expectFoldListRow, openFoldListRow } from "./expect-fold-list-row.ts";
import { OWNER_EMAIL, OWNER_PASSWORD } from "./fixtures.ts";
import { openFromSidebar } from "./open-from-sidebar.ts";
import { submitRepository } from "./submit-repository.ts";
import { scanUntilSettled } from "./scan-until-settled.ts";
import { expectResultBadge } from "./expect-result-badge.ts";
import { captureEvidence } from "./capture-evidence.ts";
import { expectNoSidewaysScroll } from "./expect-layout.ts";
import { expectOutboundLinks } from "./expect-outbound-links.ts";

// Shares the database with the other specs: it watches repositories no other spec uses and looks only at their rows.
test.describe.configure({ mode: "serial" });

const PROJECTS = {
  "example-org/kappa-app": "Broken",
  "example-org/xi-app": "Waiting for you",
  "example-org/nu-app": "Stalled",
  "example-org/lambda-app": "Moving",
  "example-org/mu-app": "Idle",
  "example-org/doctor-log-app": "Broken",
} as const;

/** Every visible badge of a row's badge line starts at the same height: the line does not wrap. */
async function expectBadgesOnOneLine(row: Locator) {
  // A bounding box is read once and does not wait: the boxes are read again until the row has a layout.
  await expect(async () => {
    const tops = await row.locator("[data-row-badges] > [data-slot=result-badge]").evaluateAll((badges) => badges.map((badge) => Math.round(badge.getBoundingClientRect().top)));
    expect(tops.length).toBeGreaterThan(0);
    expect(new Set(tops).size).toBe(1);
  }).toPass();
}

async function signIn(page: Page, path: string) {
  await page.goto(path);
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
}

test("after a scan the overview shows each project's status on its row with the numbers behind it", async ({ page }) => {
  await signIn(page, "/settings");
  for (const name of Object.keys(PROJECTS)) {
    await submitRepository(page, name);
    await expect(page.getByRole("status").first()).toContainText(`${name} is now watched.`);
  }
  await scanUntilSettled(page, Object.keys(PROJECTS));

  await openFromSidebar(page, { link: "Projects", path: "/projects", heading: "Projects" });
  // CT-32: the projects of example-org belong to no group; each row says its own status.
  const noGroup = page.getByRole("list", { name: "Projects: No group", exact: true });
  for (const [name, status] of Object.entries(PROJECTS)) {
    await expect(noGroup.locator(`[data-project="${name}"] [data-slot=fold-row-status]`)).toContainText(status);
  }

  const kappa = shown(page.locator('[data-project="example-org/kappa-app"]'));
  await expect(kappa).toContainText("The last CI run on its main branch failed.");
  // The owner's word (2026-12-01): short badges whose colour says done or not; the name and the eye open the project,
  // the rest of the row folds open to the details.
  await expect(kappa.locator('[data-run-chip="failed"]')).toHaveText("CI failed");
  await expect(kappa.locator('[data-roadmap="active"]')).toHaveText("Roadmap active");
  await expect(kappa.locator("[data-row-badges]")).not.toContainText("Alpha v1");
  await captureEvidence(page, { name: "11-overview", target: () => noGroup });
  await expectFoldListRow(page, kappa, { name: "example-org/kappa-app", href: "/projects/example-org/kappa-app" });
  const kappaDetails = await openFoldListRow(kappa);
  await expectOutboundLinks(page, 2);
  await expect(kappaDetails.locator('[data-detail="roadmap"]')).toContainText("alpha-v1 1/3 · Alpha v1");
  // Each state in the open table carries its badge's colour: a failing doctor red; counts stay uncoloured.
  await expect(kappaDetails.locator('[data-detail="doctor"] [data-tone]').first()).toHaveAttribute("data-tone", "danger");
  await expect(kappaDetails.locator('[data-detail="queued"] [data-tone]')).toHaveCount(0);
  await captureEvidence(page, { name: "12-overview-open", target: () => kappa });
  // FR-7, FR-8: a failing doctor shows its number of failures, names the codes and makes the project broken.
  await expect(kappa).toContainText("Its context doctor fails on the main branch");
  await expect(kappa.locator('[data-doctor="failing"]')).toHaveText("Doctor: 3 failures");
  await expect(kappa.locator('[data-doctor="failing"]')).toHaveAttribute("title", "archive.unstamped ×1, roadmap.stale ×2");
  await expect(shown(page.locator('[data-project="example-org/xi-app"] [data-doctor="ok"]'))).toHaveText("Doctor OK");
  // Success reads green, work in progress blue, failure red.
  await expect(shown(page.locator('[data-project="example-org/xi-app"] [data-doctor="ok"]'))).toHaveAttribute("data-tone", "success");
  await expect(kappa.locator('[data-doctor="failing"]')).toHaveAttribute("data-tone", "danger");
  await expect(shown(page.locator('[data-project="example-org/lambda-app"] [data-doctor="pending"]'))).toHaveAttribute("data-tone", "muted");
  await expect(shown(page.locator('[data-project="example-org/lambda-app"] [data-doctor="pending"]'))).toHaveText("Doctor pending");
  await expectResultBadge(page, kappa, { attribute: ["data-doctor", "failing"], tone: "danger", word: "Doctor: 3 failures" });
  await expect(shown(page.locator('[data-project="example-org/nu-app"] [data-doctor="missing"]'))).toHaveText("No doctor job");
  // Without Checks: read the codes come from the doctor job's log line (Actions: read).
  const doctorLog = shown(page.locator('[data-project="example-org/doctor-log-app"] [data-doctor="failing"]'));
  await expect(doctorLog).toHaveText("Doctor: 3 failures");
  await expect(doctorLog).toHaveAttribute("title", "roadmap-left ×1, state-stale ×2");

  const mu = shown(page.locator('[data-project="example-org/mu-app"]'));
  const muBadges = mu.locator("[data-row-badges]");
  // The owner's word (2026-12-06): only what needs attention shows in full; every other state folds into one
  // `OK: N` badge whose hint names them, and stays in the row (visually hidden) for screen readers.
  const muSummary = muBadges.locator("[data-badge-summary]");
  await expect(muSummary).toHaveCount(1);
  await expect(muSummary.locator("[data-slot=result-badge-label]")).toContainText(/^OK: \d+/);
  await expect(muSummary).toHaveAttribute("data-tone", "success");
  await expect(muSummary).toHaveAttribute("title", /No active roadmap, Waiting 0, Released, Doctor OK, .*CI passed, Quality review passed/);
  await expect(muBadges.locator('[data-slot=result-badge]:not([data-badge-summary])[data-tone="success"]')).toHaveCount(0);
  await expect(mu.locator('[data-roadmap="none"]')).toHaveText("No active roadmap");
  await expect(mu.locator('[data-roadmap="none"]')).toHaveAttribute("data-tone", "muted");
  await expect(mu.locator('[data-release="released"]')).toHaveText("Released");
  await expect(mu.locator('[data-release="released"]')).toHaveAttribute("data-tone", "success");
  await expect(mu.locator('[data-release="released"]')).toHaveAttribute("data-folded-badge", "");
  // At 1280 px a project with nothing waiting keeps its badges on one line: the folded badge alone.
  await page.setViewportSize({ width: 1280, height: 900 });
  await expectBadgesOnOneLine(mu);
  await expect(muBadges.locator("[data-slot=result-badge]")).toHaveCount(1);
  // The badges carry no numbers, versions or times: the opened row's table does.
  await expect(muBadges).not.toContainText("v1.4.0");
  await expect(muBadges).not.toContainText("Queued");
  const muDetails = await openFoldListRow(mu);
  await expect(muDetails.locator('[data-detail="queued"] td')).toHaveText("1");
  await expect(muDetails.locator('[data-detail="open-changes"] td')).toHaveText("0");
  await expect(muDetails.locator('[data-detail="release"] td')).toHaveText("Release v1.4.0 (2026-11-03)");
  await expect(muDetails.locator('[data-detail="ci"]')).toContainText("CI passed");
  await expect(muDetails.locator('[data-detail="read"] td')).not.toBeEmpty();
  await captureEvidence(page, { name: "10-overview-badges", target: () => mu });
  await expect(shown(page.locator('[data-project="example-org/xi-app"]'))).toContainText("Waiting 1");

  // FR-8: the sidebar shows each project's status as an icon that keeps its word.
  // example-org belongs to no group: its projects list under the sidebar's No group (CT-33).
  const sidebarProjects = page.getByRole("list", { name: "No group", exact: true });
  await expect(sidebarProjects.getByRole("link", { name: "example-org/kappa-app" })).toContainText("Broken");
  await expect(sidebarProjects.getByRole("link", { name: "example-org/mu-app" }).locator('[data-status="idle"]')).toHaveAttribute("title", "Idle");
  // An idle project's moon is blue.
  await expect(sidebarProjects.getByRole("link", { name: "example-org/mu-app" }).locator('[data-status="idle"]')).toHaveClass(/text-blue/);
});

test.describe("on a 390 px phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the overview fits without horizontal scroll", async ({ page }) => {
    await signIn(page, "/projects");
    await expect(page.getByRole("heading", { name: "Projects", level: 1 })).toBeVisible();
    await expectNoSidewaysScroll(page);
  });
});
