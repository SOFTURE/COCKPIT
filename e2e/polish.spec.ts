import { mkdir } from "node:fs/promises";
import path from "node:path";
import type { Page } from "@playwright/test";
import { authMessages } from "@softure-ai/auth";
import { mcpAccessMessages } from "@softure-ai/mcp-access";
import { submitLogin } from "@softure-ai/testing/playwright";
import { expect, shown, test } from "./test.ts";
import { en } from "../messages/en.ts";
import { fillMessage } from "../messages/index.ts";
import { authPl } from "../messages/packages/auth-pl.ts";
import { mcpAccessPl } from "../messages/packages/mcp-access-pl.ts";
import { pl } from "../messages/pl.ts";
import { OWNER_EMAIL, OWNER_PASSWORD } from "./fixtures.ts";
import { submitRepository } from "./submit-repository.ts";
import { closeEntry, openEntry } from "./open-entry.ts";

// The server of the "polish" project runs the same build with APP_LOCALE=pl on its own database. No English copy of
// COCKPIT or of the modules it configures may show on its screens; text from the repositories is shown as written.
test.describe.configure({ mode: "serial" });

type Tree = { readonly [key: string]: string | Tree | undefined };

/** Every leaf of `english` that the Polish tree words differently, as `[english, polish]` pairs. */
function pairTexts(english: Tree, polish: Tree): [string, string][] {
  return Object.entries(english).flatMap(([key, value]): [string, string][] => {
    const other = polish[key];
    if (typeof value === "string") {
      return typeof other === "string" && other !== value ? [[value, other]] : [];
    }
    return value === undefined || other === undefined || typeof other === "string" ? [] : pairTexts(value, other);
  });
}

/**
 * The English phrases to look for: the parts of each English text between its placeholders that hold at least two
 * words and do not appear in its Polish text too (a file name, a command, a product name).
 */
function toEnglishPhrases(pairs: readonly [string, string][]): string[] {
  const phrases = pairs.flatMap(([english, polish]) =>
    english
      .split(/\{\w+\}/u)
      .map((part) => part.trim().replace(/[.:,;]+$/u, ""))
      .filter((part) => /\p{L}{2,}\s+\p{L}{2,}/u.test(part) && !polish.includes(part)),
  );
  return [...new Set(phrases)];
}

const ENGLISH_PHRASES = toEnglishPhrases([
  ...pairTexts(en, pl),
  ...pairTexts(authMessages.en, authPl),
  ...pairTexts(mcpAccessMessages.en, mcpAccessPl),
]);

/** The visible text of the page plus every accessible name, title and placeholder written in its markup. */
async function readPageCopy(page: Page): Promise<string> {
  return page.evaluate(() => {
    const attributes = [...document.querySelectorAll("[aria-label], [title], [placeholder], [alt]")].flatMap((element) =>
      ["aria-label", "title", "placeholder", "alt"].map((name) => element.getAttribute(name) ?? ""),
    );
    return [document.title, document.body.innerText, ...attributes].join("\n");
  });
}

async function expectNoEnglishCopy(page: Page, route: string) {
  await page.goto(route);
  await page.waitForLoadState("networkidle");
  const copy = await readPageCopy(page);
  const found = ENGLISH_PHRASES.filter((phrase) => copy.includes(phrase));
  expect(found, `English copy on ${route}`).toEqual([]);
}

const WATCHED = ["example-org/xi-app", "example-org/kappa-app", "example-org/omicron-app"];
const ROUTES = [
  "/inbox",
  "/projects",
  "/settings",
  "/settings/team",
  "/scan-status",
  "/broadcast",
  "/projects/example-org/omicron-app",
  "/projects/example-org/omicron-app/history",
  "/projects/example-org/omicron-app/history?tab=merges",
  "/projects/example-org/omicron-app/history?tab=doctor",
  "/broadcast?tab=sent",
  "/actions",
  "/actions?tab=runs",
  "/projects/example-org/omicron-app/roadmaps/omicron-v1",
  "/projects/example-org/kappa-app",
  "/account/password",
  "/account/mcp",
];
/** Screens whose screenshots prove the item (roadmap baseline): inbox, overview, settings and an inbox project tab. */
const EVIDENCE_SCREENS = [
  { name: "01-inbox", route: "/inbox" },
  { name: "02-overview", route: "/projects" },
  { name: "03-settings", route: "/settings" },
  { name: "04-inbox-project-tab", route: "/inbox?project=example-org/omicron-app" },
];

test("the sign-in page speaks Polish and the html element says so", async ({ page }) => {
  expect(ENGLISH_PHRASES.length).toBeGreaterThan(300);
  await expectNoEnglishCopy(page, "/login");
  await expect(shown(page.locator("html"))).toHaveAttribute("lang", "pl");
  await expect(page.getByRole("button", { name: authPl.login.submit })).toBeVisible();
});

async function signIn(page: Page, route: string) {
  await page.goto(route);
  await submitLogin(page, { copy: authPl, email: OWNER_EMAIL, password: OWNER_PASSWORD });
}

/** Waits until the scan page shows a Polish date ("23 lis 2026, 20:05") on the row of every named repository. */
async function expectScannedInPolish(page: Page, names: readonly string[]) {
  const scanned = page.getByRole("region", { name: pl.scan.projectsHeading, exact: true }).getByRole("listitem");
  for (const name of names) {
    await expect(scanned.filter({ hasText: name })).toContainText(/\d{1,2} \p{L}{3} \d{4}, \d{2}:\d{2}/u, { timeout: 10_000 });
  }
}

// One long flow (watch, scan, every screen, the dialog) ran close to the 30 s budget under four workers, so each step
// is its own test; the file runs serially, so later steps read what the first one watched and scanned.
test("the watched repositories are scanned with Polish dates", async ({ page }) => {
  await signIn(page, "/settings");
  await expect(page.getByRole("heading", { name: pl.settings.title, level: 1 })).toBeVisible();
  for (const name of WATCHED) {
    await submitRepository(page, name, pl.repositories);
    await expect(page.getByRole("status").first()).toContainText(fillMessage(pl.repositories.added, { name }));
  }
  await page.goto("/scan-status");
  await page.getByRole("button", { name: pl.scan.scanNow }).click();
  // The rows sit in the owner's project groups (CT-35): every group's list inside the Projects card.
  await expectScannedInPolish(page, WATCHED);
});

for (const route of ROUTES) {
  test(`${route} speaks Polish`, async ({ page }) => {
    await signIn(page, route);
    await expectNoEnglishCopy(page, route);
  });
}

test("the inbox entry's details dialog speaks Polish", async ({ page }) => {
  await signIn(page, "/inbox");
  await expect(page.getByRole("heading", { name: pl.inbox.title, level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: pl.inbox.details }).first()).toBeVisible();
  const dialog = await openEntry(page.getByRole("list", { name: pl.inbox.listLabel }).getByRole("listitem").first());
  for (const heading of [pl.inbox.dialogWhat, pl.inbox.dialogWhere, pl.inbox.dialogAnswers]) {
    await expect(dialog.getByRole("heading", { name: heading })).toBeVisible();
  }
  await expect(dialog.getByRole("button", { name: pl.inbox.answers.yes })).toBeVisible();
  await closeEntry(dialog);
});

test("the Polish screens are captured as evidence when asked", async ({ page }) => {
  const evidenceDir = process.env.E2E_EVIDENCE_DIR;
  test.skip(evidenceDir === undefined, "evidence is taken only when E2E_EVIDENCE_DIR is set");
  if (evidenceDir === undefined) {
    return;
  }
  // Four screens and three dialogs at two widths in two themes take longer than one test's default.
  test.setTimeout(240_000);
  await mkdir(evidenceDir, { recursive: true });
  // A long owner step for the details dialog's evidence (entry-dialog-header-footer): watched only when evidence is taken.
  await signIn(page, "/settings");
  await submitRepository(page, "example-org/eta-app", pl.repositories);
  await page.goto("/scan-status");
  await page.getByRole("button", { name: pl.scan.scanNow }).click();
  await expectScannedInPolish(page, ["example-org/eta-app"]);
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      for (const screen of EVIDENCE_SCREENS) {
        await page.goto(screen.route);
        await page.waitForLoadState("networkidle");
        await page.screenshot({ path: path.join(evidenceDir, `${screen.name}-after-${String(width)}-${colorScheme}.png`), fullPage: true });
      }
      // The inbox entry's details dialog, in Polish (readable inbox).
      await page.goto("/inbox");
      const entryDialog = await openEntry(page.getByRole("list", { name: pl.inbox.listLabel }).getByRole("listitem").first());
      await page.screenshot({ path: path.join(evidenceDir, `inbox-dialog-after-${String(width)}-${colorScheme}.png`) });
      await closeEntry(entryDialog);
      await page.goto("/inbox?project=example-org/eta-app");
      const longDialog = await openEntry(page.getByRole("list", { name: pl.inbox.listLabel }).getByRole("listitem").filter({ hasText: "mail provider key" }));
      await page.screenshot({ path: path.join(evidenceDir, `long-entry-dialog-top-${String(width)}-${colorScheme}.png`) });
      await longDialog.evaluate((element) => element.scrollTo({ top: element.scrollHeight }));
      await page.screenshot({ path: path.join(evidenceDir, `long-entry-dialog-bottom-${String(width)}-${colorScheme}.png`) });
      await closeEntry(longDialog);
    }
  }
});
