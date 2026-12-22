import type { Locator, Page } from "@playwright/test";
import { authMessages } from "@softure-ai/auth";
import { submitLogin } from "@softure-ai/testing/playwright";
import { expect, shown, test } from "./test.ts";
import { addRoutine } from "./add-routine.ts";
import { E2E_FORGE_TOKEN, FAKE_FORGE_PORT, OWNER_EMAIL, OWNER_PASSWORD } from "./fixtures.ts";
import { inboxEntryRows } from "./entry-rows.ts";
import { submitRepository } from "./submit-repository.ts";
import { scanUntilSettled } from "./scan-until-settled.ts";
import { closeEntry, openEntry, sendAnswer } from "./open-entry.ts";
import { expectNoSidewaysScroll } from "./expect-layout.ts";
import { expectTouchTarget } from "./expect-touch-target.ts";
import { expectOutboundLinks } from "./expect-outbound-links.ts";

// Shares the database with the other specs: it watches repositories no other spec uses and looks only at their rows.
test.describe.configure({ mode: "serial" });

const ANSWER_TRIGGER = "trig_e2e_theta_answer";

async function signIn(page: Page, path: string) {
  await page.goto(path);
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
}

async function watchAndScan(page: Page, names: readonly string[]) {
  await page.goto("/settings");
  for (const name of names) {
    await submitRepository(page, name);
    await expect(page.getByRole("status").first()).toContainText(`${name} is now watched.`);
  }
  await scanUntilSettled(page, names);
}

function entryRow(page: Page, text: string) {
  return inboxEntryRows(page).filter({ hasText: text });
}

test("an answer with a note becomes one cockpit issue and the entry shows sent with its link", async ({ page, request }) => {
  await signIn(page, "/settings");
  await watchAndScan(page, ["example-org/theta-app", "example-org/iota-app"]);
  await addRoutine(page, "example-org/theta-app", ANSWER_TRIGGER);

  await page.goto("/inbox");
  const row = entryRow(page, "Approve the theta-app pricing page");
  // The row is compact: the item and the title, no answer buttons; the details dialog holds the answer.
  await expect(row.getByRole("group", { name: "Your answer" })).toHaveCount(0);
  const dialog = await openEntry(row);
  await expect(dialog.getByRole("heading", { name: "Approve the theta-app pricing page" })).toBeVisible();
  await expect(dialog.locator("[data-details-header]")).toContainText("TH-2");
  await expect(dialog).toContainText("What to do");
  await expect(dialog).toContainText("Where it comes from");
  await expect(dialog).toContainText("What your answer does");
  await dialog.getByRole("group", { name: "Your answer" }).getByRole("button", { name: "Yes" }).click();
  await dialog.getByLabel("Note (optional)").fill("Ship it with the yearly plan.");
  await expect(dialog).toContainText("Send Yes to example-org/theta-app?");
  await sendAnswer(dialog);

  // The page refreshes with the answer: the dialog and then the row show the issue it became.
  await expect(dialog.getByRole("link", { name: "Yes · issue #1" })).toBeVisible();
  await closeEntry(dialog);
  await expect(row.getByRole("link", { name: "Yes · issue #1" })).toBeVisible();
  await expectOutboundLinks(page);
  await page.reload();
  await expect(entryRow(page, "Approve the theta-app pricing page")).toContainText("Sent");
  await expect(entryRow(page, "Approve the theta-app pricing page").getByRole("link", { name: "Yes · issue #1" })).toBeVisible();

  const created = await request.get(`http://127.0.0.1:${String(FAKE_FORGE_PORT)}/__issues/example-org/theta-app`);
  const issues = (await created.json()) as { body: string; labels: string[] }[];
  expect(issues).toHaveLength(1);
  expect(issues[0]?.labels).toEqual(["cockpit"]);
  expect(issues[0]?.body).toContain('<!-- cockpit: {"entry":"oq-theta-1","answer":"yes"} -->');
  expect(issues[0]?.body).toContain("> Ship it with the yearly plan.");
  // The answer wakes the project: its routine fires once for the issue.
  const fires = await request.get(`http://127.0.0.1:${String(FAKE_FORGE_PORT)}/__fires/${ANSWER_TRIGGER}`);
  expect(((await fires.json()) as { status: number }[]).map((fire) => fire.status)).toEqual([200]);
});

async function readCount(locator: Locator): Promise<number> {
  if ((await locator.count()) === 0) {
    return 0;
  }
  const digits = /(\d+)\s*$/.exec((await locator.first().innerText()).trim());
  return digits?.[1] === undefined ? 0 : Number(digits[1]);
}

/** The inbox's counters as the page shows them: the sidebar badge, the shown tab and the Waiting heading. */
async function readInboxCounters(page: Page) {
  const sidebar = await readCount(page.getByRole("list", { name: "Main" }).getByRole("listitem").filter({ hasText: "Inbox" }));
  const tab = await readCount(page.getByRole("navigation", { name: "Projects with entries" }).locator('[aria-current="page"] [data-slot=tab-bar-count]'));
  const waiting = await readCount(page.getByRole("region", { name: "Waiting for you", exact: true }).locator("[data-count]"));
  return { sidebar, tab, waiting };
}

test("an answered entry leaves the waiting count everywhere and is listed apart until the project settles it", async ({ page }) => {
  await signIn(page, "/inbox");
  // Other specs scan the shared database in parallel: read the counters of one page load together until they agree.
  await expect(async () => {
    await page.goto("/inbox");
    const counters = await readInboxCounters(page);
    expect(counters.tab).toBe(counters.sidebar);
    expect(counters.waiting).toBe(counters.sidebar);
  }).toPass({ intervals: [1_000], timeout: 30_000 });

  // theta-app's one entry is answered (the test above): its tab counts nothing, the entry sits under the answered card.
  await page.goto("/inbox?project=example-org/theta-app");
  const projectCounters = await readInboxCounters(page);
  expect(projectCounters.tab).toBe(0);
  expect(projectCounters.waiting).toBe(0);
  const answered = page.getByRole("region", { name: "Answered, waiting for the project", exact: true });
  await expect(answered.locator("[data-count]")).toHaveText("1");
  await expect(answered.getByRole("list", { name: "Entries you answered that the project still lists" }).getByRole("listitem")).toContainText("Approve the theta-app pricing page");
  await expect(page.getByRole("list", { name: "Entries waiting for you, oldest first" })).toHaveCount(0);

  // The project page counts and groups the same way.
  await page.goto("/projects/example-org/theta-app?tab=waiting");
  await expect(page.getByRole("region", { name: "Waiting for you", exact: true }).locator("[data-count]").first()).toHaveText("0");
  await expect(page.getByRole("list", { name: "Entries you answered that the project still lists" }).getByRole("listitem")).toContainText("Approve the theta-app pricing page");
});

test("a project without the cockpit label shows why and the entry stays unanswered", async ({ page, request }) => {
  await signIn(page, "/inbox");
  const row = entryRow(page, "Confirm the iota-app import format");
  const dialog = await openEntry(row);
  await dialog.getByRole("button", { name: "Later" }).click();
  await sendAnswer(dialog);

  await expect(dialog.getByRole("status").last()).toContainText("The project has no cockpit label, so no issue was created.");
  await page.reload();
  const reopened = await openEntry(entryRow(page, "Confirm the iota-app import format"));
  await expect(reopened.getByRole("group", { name: "Your answer" })).toBeVisible();
  const created = await request.get(`http://127.0.0.1:${String(FAKE_FORGE_PORT)}/__issues/example-org/iota-app`);
  expect(await created.json()).toEqual([]);
});

test("a page refresh while the answer is on its way keeps the dialog's answer and shows why nothing was sent", async ({ page, request }) => {
  // Master CI run 46938596272: the header's refresh (a scan had ended) asked for the page just before the answer was
  // sent, the server rendered it while the answer was being sent, and that render, applied after the answer's result,
  // showed the entry as sending: the form and the failure it held were gone, and the dialog said "Sending" for good.
  // The browser holds the refresh and the fake forge holds the label read, so the two meet the same way every time.
  const hold = `http://127.0.0.1:${String(FAKE_FORGE_PORT)}/__label-hold/example-org/iota-app`;
  await signIn(page, "/inbox");
  const dialog = await openEntry(entryRow(page, "Confirm the iota-app import format"));
  await dialog.getByRole("button", { name: "Later" }).click();

  let letRefreshGo = () => undefined as void;
  const refreshAsked = new Promise<void>((asked) => {
    void page.route(/\/inbox\?_rsc=/u, async (route) => {
      asked();
      await new Promise<void>((go) => {
        letRefreshGo = go;
      });
      await route.continue();
    });
  });
  // The header's Refresh sits behind the dialog: once its scan ends, the page asks for its data again (CT-9).
  await shown(page.locator('[aria-label="Refresh of every project"] button')).evaluate((button) => {
    (button as HTMLButtonElement).click();
  });
  await refreshAsked;
  expect((await request.post(hold)).status()).toBe(200);
  try {
    const answered = page.waitForResponse((response) => response.request().method() === "POST" && response.request().headers()["next-action"] !== undefined);
    await dialog.getByRole("button", { name: "Send answer" }).click();
    // The answer is claimed and waits for the label read: the refresh is rendered now, with the entry being sent.
    await expect.poll(async () => ((await (await request.get(hold)).json()) as { waiting: number }).waiting).toBe(1);
    const refreshed = page.waitForResponse(/\/inbox\?_rsc=/u);
    letRefreshGo();
    await (await refreshed).finished();
    expect((await request.delete(hold)).status()).toBe(200);
    await (await answered).finished();
  } finally {
    letRefreshGo();
    await request.delete(hold);
    await page.unrouteAll({ behavior: "ignoreErrors" });
  }

  const openDialog = page.getByRole("dialog");
  await expect(openDialog.getByRole("status").last()).toContainText("The project has no cockpit label, so no issue was created.");
  await expect(openDialog.getByRole("button", { name: "Send answer" })).toBeEnabled();
  await expect(openDialog.locator('[data-answer-state="sending"]')).toHaveCount(0);
});

test("an answer turns done once its issue is closed, even after the issue lost the cockpit label", async ({ page, request }) => {
  await signIn(page, "/settings");
  await watchAndScan(page, ["example-org/closure-app"]);

  await page.goto("/inbox");
  const row = entryRow(page, "Approve the closure-app retention policy");
  const dialog = await openEntry(row);
  await dialog.getByRole("group", { name: "Your answer" }).getByRole("button", { name: "Yes" }).click();
  await sendAnswer(dialog);
  await expect(dialog.getByRole("link", { name: "Yes · issue #1" })).toBeVisible();

  // The owner takes the cockpit label off and closes the issue: the labelled list no longer holds it (#166).
  const forge = `http://127.0.0.1:${String(FAKE_FORGE_PORT)}`;
  expect((await request.post(`${forge}/__issues/example-org/closure-app/1/close`)).status()).toBe(200);
  const listed = await request.get(`${forge}/repos/example-org/closure-app/issues?labels=cockpit`, { headers: { authorization: `Bearer ${E2E_FORGE_TOKEN}` } });
  expect(await listed.json()).toEqual([]);

  // The next scan reads the issue by its number and the answer is done.
  test.info().setTimeout(test.info().timeout + 40_000);
  await expect(async () => {
    await page.goto("/scan-status");
    await page.getByRole("button", { name: "Scan now" }).click();
    await page.goto("/inbox");
    const answered = entryRow(page, "Approve the closure-app retention policy");
    await expect(answered.getByText("Done", { exact: true })).toBeVisible({ timeout: 5_000 });
    await expect(answered.getByRole("link", { name: "Yes · issue #1" })).toBeVisible();
  }).toPass({ intervals: [1_000], timeout: 40_000 });
});

test.describe("on a 390 px phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("every answer control is at least 44 px high and nothing scrolls sideways", async ({ page }) => {
    await signIn(page, "/inbox");
    const row = entryRow(page, "Confirm the iota-app import format");
    const details = row.getByRole("button", { name: "Details and answer" });
    await expectTouchTarget(details);
    const dialog = await openEntry(row);
    const choices = dialog.getByRole("group", { name: "Your answer" }).getByRole("button");
    await expect(choices).toHaveCount(3);
    for (const choice of await choices.all()) {
      await expectTouchTarget(choice);
    }
    await choices.first().click();
    for (const name of ["Send answer", "Back"]) {
      await expectTouchTarget(dialog.getByRole("button", { name }));
    }
    await expectNoSidewaysScroll(page);
  });
});
