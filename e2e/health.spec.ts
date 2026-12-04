import type { Page } from "@playwright/test";
import { authMessages } from "@softure-ai/auth";
import { submitLogin } from "@softure-ai/testing/playwright";
import { expect, shown, test } from "./test.ts";
import { OWNER_EMAIL, OWNER_PASSWORD } from "./fixtures.ts";
import { submitRepository } from "./submit-repository.ts";
import { scanUntilSettled } from "./scan-until-settled.ts";
import { captureEvidence } from "./capture-evidence.ts";
import { holdScanRefresh } from "./hold-scan-refresh.ts";
import { expectOutboundLinks } from "./expect-outbound-links.ts";

// FR-17: health from the projects' observability backend (the fake Grafana of e2e/fake-forge.ts). Shares the
// database with the other specs: it watches repositories no other spec uses and looks only at their rows.
test.describe.configure({ mode: "serial" });

const PROJECTS = ["example-org/upsilon-app", "example-org/phi-app", "example-org/chi-app", "example-org/psi-app"] as const;

async function signIn(page: Page, path: string) {
  await page.goto(path);
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
}

test("after a scan an unhealthy project is broken, a healthy one says so, and one without a source shows nothing", async ({ page }) => {
  await signIn(page, "/settings");
  for (const name of PROJECTS) {
    await submitRepository(page, name);
    await expect(page.getByRole("status").first()).toContainText(`${name} is now watched.`);
  }
  await scanUntilSettled(page, PROJECTS);

  await page.goto("/projects");
  const upsilon = shown(page.locator('[data-project="example-org/upsilon-app"]'));
  await expect(upsilon.locator("[data-slot=fold-row-status]")).toContainText("Broken");
  await expect(upsilon).toContainText("Its observability backend reports alerts firing.");
  await expect(upsilon.locator('[data-health="unhealthy"]')).toHaveText("Unhealthy: 1 alert firing");
  await expect(upsilon.locator('[data-health="unhealthy"]')).toHaveAttribute("title", "Upsilon app silent");

  const phi = shown(page.locator('[data-project="example-org/phi-app"]'));
  await expect(phi.locator("[data-slot=fold-row-status]")).toContainText("Idle");
  await expect(phi.locator('[data-health="healthy"]')).toHaveText("Healthy");
  await expect(phi.locator('[data-health="healthy"]')).toHaveAttribute("data-tone", "success");

  // A source that fails shows unknown with the reason and does not make the project broken.
  const chi = shown(page.locator('[data-project="example-org/chi-app"]'));
  await expect(chi.locator("[data-slot=fold-row-status]")).toContainText("Idle");
  await expect(chi.locator('[data-health="unknown"]')).toHaveText("Health unknown");
  await expect(chi.locator('[data-health="unknown"]')).toHaveAttribute("title", /None of its alert rules is in the observability backend/);

  // No rules file: nothing extra, status computed as before.
  await expect(shown(page.locator('[data-project="example-org/psi-app"]'))).toHaveCount(1);
  await expect(shown(page.locator('[data-project="example-org/psi-app"] [data-health]'))).toHaveCount(0);

  await page.goto("/projects/example-org/upsilon-app?tab=production");
  const details = page.getByRole("region", { name: "Health" });
  await expect(details.locator('[data-health="unhealthy"]')).toHaveText("Unhealthy: 1 alert firing");
  await expect(details).toContainText("Upsilon app silent");

  // GH-4: the log errors of the last 24 hours in the same block, with a link to the records; never a health signal.
  for (const size of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size);
    const logErrors = details.locator('[data-detail="log-errors"]');
    await expect(logErrors).toContainText("Log errors (24 h)");
    await expect(logErrors.locator("[data-log-errors]")).toHaveText("12");
    await expect(logErrors.locator("[data-log-errors]")).toHaveAttribute("data-tone", "danger");
    const explore = logErrors.getByRole("link", { name: "Show in Grafana" });
    await expect(explore).toBeVisible();
    await expect(explore).toHaveAttribute("href", /\/grafana\/explore\?schemaVersion=1&orgId=1&panes=.*upsilon-alerts/);
    await expect(explore).toHaveAttribute("target", "_blank");
    await expect.poll(async () => {
      const box = await logErrors.boundingBox();
      return (box?.x ?? 0) + (box?.width ?? Infinity);
    }).toBeLessThanOrEqual(size.width);
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await captureEvidence(page, { name: "01-log-errors", target: (current) => current.getByRole("region", { name: "Health" }) });
  await page.goto("/projects/example-org/phi-app?tab=production");
  const phiErrors = page.getByRole("region", { name: "Health" }).locator('[data-detail="log-errors"] [data-log-errors]');
  await expect(phiErrors).toHaveText("0");
  await expect(phiErrors).toHaveAttribute("data-tone", "muted");
  await page.goto("/projects/example-org/psi-app");
  await expect(page.getByRole("heading", { name: "example-org/psi-app", level: 1 })).toBeVisible();
  await expect(page.getByRole("region", { name: "Health" })).toHaveCount(0);
  await expect(shown(page.locator('[data-tab="production"]'))).toHaveCount(0);
});

// GH-1: the folder comes from a rules file at any known path, or else from the repository name.
const FOUND_PROJECTS = ["example-org/sigma-health-app", "example-org/lambda-health-app"] as const;

test("a project with its rules file at grafana/alert-rules.json and one without a file both show health and their source", async ({ page }) => {
  await holdScanRefresh(page);
  await signIn(page, "/settings");
  for (const name of FOUND_PROJECTS) {
    await submitRepository(page, name);
    await expect(page.getByRole("status").first()).toContainText(`${name} is now watched.`);
  }
  await scanUntilSettled(page, FOUND_PROJECTS);

  await page.goto("/projects");
  // Every rule of the folder counts: the firing one is not in sigma's rules file.
  const sigma = shown(page.locator('[data-project="example-org/sigma-health-app"]'));
  await expect(sigma.locator("[data-slot=fold-row-status]")).toContainText("Broken");
  await expect(sigma.locator('[data-health="unhealthy"]')).toHaveText("Unhealthy: 1 alert firing");
  await expect(sigma.locator('[data-health="unhealthy"]')).toHaveAttribute("title", "Sigma app slow");
  const lambda = shown(page.locator('[data-project="example-org/lambda-health-app"]'));
  await expect(lambda.locator("[data-slot=fold-row-status]")).toContainText("Idle");
  await expect(lambda.locator('[data-health="healthy"]')).toHaveText("Healthy");

  await page.goto("/projects/example-org/sigma-health-app?tab=production");
  const sigmaSource = page.getByRole("region", { name: "Health" }).locator('[data-detail="health-source"]');
  await expect(sigmaSource).toContainText("Folder sigma-alerts alerts, from the rules file grafana/alert-rules.json");
  const alerts = sigmaSource.getByRole("link", { name: "Alerts in Grafana" });
  await expect(alerts).toHaveAttribute("href", /\/grafana\/alerting\/list\?search=namespace%3A%22sigma-alerts%20alerts%22$/);
  await expect(alerts).toHaveAttribute("target", "_blank");
  await expectOutboundLinks(page);
  await captureEvidence(page, { name: "01-source-file", target: (current) => current.getByRole("region", { name: "Health" }) });

  await page.goto("/projects/example-org/lambda-health-app?tab=production");
  const lambdaSource = page.getByRole("region", { name: "Health" }).locator('[data-detail="health-source"]');
  await expect(lambdaSource).toContainText("Folder lambda-health-app alerts, found by the repository name");
  await expect(lambdaSource.getByRole("link", { name: "Alerts in Grafana" })).toBeVisible();
  await captureEvidence(page, { name: "02-source-name", target: (current) => current.getByRole("region", { name: "Health" }) });
});
