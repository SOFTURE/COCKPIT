import type { APIRequestContext, Page } from "@playwright/test";
import { authMessages } from "@softure-ai/auth";
import { submitLogin } from "@softure-ai/testing/playwright";
import { expect, shown, test } from "./test.ts";
import { addRoutine } from "./add-routine.ts";
import { FAKE_FORGE_PORT, MCP_BROADCAST, OWNER_EMAIL, OWNER_PASSWORD } from "./fixtures.ts";
import { inboxEntryRows } from "./entry-rows.ts";
import { boardColumnByKey, expectCardIds, openSection, roadmapSection } from "./plan-board.ts";
import { captureEvidence } from "./capture-evidence.ts";
import { submitRepository } from "./submit-repository.ts";
import { scanUntilSettled } from "./scan-until-settled.ts";

// Shares the database with the other specs: it watches a repository no other spec uses and looks only at its rows.
test.describe.configure({ mode: "serial" });

const PROJECT = "example-org/sigma-app";
const ANSWERED_PROJECT = "example-org/tau-app";
const ROADMAP_PROJECT = "example-org/ledger-app";
const ANSWER_TRIGGER = "trig_e2e_tau_answer";
const OPEN_MARKER = "<<<cockpit:untrusted-data>>>";
const CLOSE_MARKER = "<<<cockpit:end-untrusted-data>>>";

async function signIn(page: Page, path: string) {
  await page.goto(path);
  await submitLogin(page, { copy: authMessages.en, email: OWNER_EMAIL, password: OWNER_PASSWORD });
}

let callId = 0;

/** Calls one tool over HTTP as an assistant does and returns the parsed answer between the markers. */
async function callTool(request: APIRequestContext, token: string, name: string, args: Record<string, unknown> = {}): Promise<unknown> {
  callId += 1;
  const response = await request.post("/api/mcp", {
    headers: { authorization: `Bearer ${token}`, accept: "application/json, text/event-stream", "mcp-protocol-version": "2025-06-18" },
    data: { jsonrpc: "2.0", id: callId, method: "tools/call", params: { name, arguments: args } },
  });
  expect(response.status()).toBe(200);
  const body = await response.text();
  const json = body.startsWith("{") ? body : (body.split("\n").find((line) => line.startsWith("data:")) ?? "").slice(5);
  const message = JSON.parse(json) as { result: { content: { text: string }[]; isError?: boolean } };
  expect(message.result.isError ?? false).toBe(false);
  const text = message.result.content[0]?.text ?? "";
  return JSON.parse(text.slice(text.indexOf(OPEN_MARKER) + OPEN_MARKER.length, text.lastIndexOf(CLOSE_MARKER)));
}

interface EntryAnswer {
  readonly project: string;
  readonly id: string;
  readonly text: string;
  readonly ageDays: number | null;
}

/** Calls one tool over HTTP and returns the JSON-RPC message, for answers outside the markers and refusals. */
async function callRaw(request: APIRequestContext, token: string, name: string, args: Record<string, unknown>): Promise<{ result?: { content: { text: string }[]; isError?: boolean }; error?: { message: string } }> {
  callId += 1;
  const response = await request.post("/api/mcp", {
    headers: { authorization: `Bearer ${token}`, accept: "application/json, text/event-stream", "mcp-protocol-version": "2025-06-18" },
    data: { jsonrpc: "2.0", id: callId, method: "tools/call", params: { name, arguments: args } },
  });
  expect(response.status()).toBe(200);
  const body = await response.text();
  return JSON.parse(body.startsWith("{") ? body : (body.split("\n").find((line) => line.startsWith("data:")) ?? "").slice(5)) as {
    result?: { content: { text: string }[]; isError?: boolean };
    error?: { message: string };
  };
}

async function issueToken(page: Page, name: string, canWrite: boolean): Promise<string | undefined> {
  await page.goto("/account/mcp");
  await shown(page.getByLabel("Name", { exact: true })).fill(name);
  if (canWrite) {
    await shown(page.getByLabel("Allow changes")).check();
  }
  await page.getByRole("button", { name: "Create token" }).click();
  await expect(shown(page.getByText(canWrite ? "This token can read and change data." : "This token can only read."))).toBeVisible();
  return /sftmcp_[A-Za-z0-9_-]+/.exec(await page.content())?.[0];
}

test("an assistant with a read token reads the same inbox, overview and project as the screens", async ({ page, request }) => {
  await signIn(page, "/settings");
  await submitRepository(page, PROJECT);
  await expect(page.getByRole("status").first()).toContainText(`${PROJECT} is now watched.`);
  await scanUntilSettled(page, [PROJECT]);

  await page.goto("/settings");
  await page.getByRole("link", { name: "Manage tokens" }).click();
  await expect(page).toHaveURL(/\/account\/mcp$/);
  await expect(shown(page.getByText("get_overview")).first()).toBeVisible();
  await shown(page.getByLabel("Name", { exact: true })).fill("Phone assistant");
  await page.getByRole("button", { name: "Create token" }).click();
  await expect(shown(page.getByText("This token can only read."))).toBeVisible();
  const token = /sftmcp_[A-Za-z0-9_-]+/.exec(await page.content())?.[0];
  expect(token).toBeDefined();
  if (token === undefined) return;

  const inbox = (await callTool(request, token, "get_inbox")) as { unansweredCount: number; entries: EntryAnswer[] };
  const entries = inbox.entries.filter((entry) => entry.project === PROJECT);
  expect(entries.map((entry) => entry.text)).toEqual(["Choose the sigma-app storage plan", "Release sigma-app after SG-3"]);

  await page.goto("/inbox");
  const rows = inboxEntryRows(page).filter({ hasText: PROJECT });
  await expect(rows).toHaveCount(2);
  for (const [index, entry] of entries.entries()) {
    await expect(rows.nth(index)).toContainText(entry.text);
    await expect(rows.nth(index)).toContainText(`${String(entry.ageDays)} days`);
  }
  // The inbox count covers every watched project, and other specs add theirs meanwhile: the screen and a fresh answer
  // are compared together until they agree.
  const inboxItem = page.getByRole("list", { name: "Main" }).getByRole("listitem").filter({ hasText: "Inbox" });
  await expect(async () => {
    const fresh = (await callTool(request, token, "get_inbox")) as { unansweredCount: number };
    await page.reload();
    await expect(inboxItem).toHaveText(new RegExp(`^Inbox\\s*${String(fresh.unansweredCount)}$`), { timeout: 2_000 });
  }).toPass({ timeout: 20_000 });

  const overview = (await callTool(request, token, "get_overview")) as {
    groups: { status: string; projects: { project: string; numbers: { waiting: number; unanswered: number; activeRoadmap: { slug: string; done: number; total: number } } | null }[] }[];
  };
  const group = overview.groups.find((candidate) => candidate.projects.some((project) => project.project === PROJECT));
  const numbers = group?.projects.find((project) => project.project === PROJECT)?.numbers;
  expect(group?.status).toBe("waiting");
  expect(numbers?.unanswered).toBe(2);

  await page.goto("/projects");
  const overviewRow = shown(page.locator(`[data-project="${PROJECT}"]`));
  await expect(overviewRow).toHaveCount(1);
  await expect(overviewRow).toContainText(`Waiting ${String(numbers?.waiting)}`);
  await expect(overviewRow).toContainText(`${String(numbers?.activeRoadmap.slug)} ${String(numbers?.activeRoadmap.done)}/${String(numbers?.activeRoadmap.total)}`);
  await expect(overviewRow.locator("[data-slot=fold-row-status]")).toContainText("Waiting for you");

  const detail = (await callTool(request, token, "get_project", { project: PROJECT })) as { project: { status: string }; entries: EntryAnswer[] };
  expect(detail.project.status).toBe("waiting");
  expect(detail.entries.map((entry) => entry.id)).toEqual(["oq-sigma-1", "oq-sigma-2"]);
});

test("the MCP endpoint refuses a request without a token, and assistants find the OAuth server", async ({ request }) => {
  const anonymous = await request.post("/api/mcp", {
    headers: { accept: "application/json, text/event-stream" },
    data: { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "get_inbox", arguments: {} } },
    maxRedirects: 0,
  });
  expect(anonymous.status()).toBe(401);
  const challenge = anonymous.headers()["www-authenticate"] ?? "";
  expect(challenge).toContain("resource_metadata=");
  // Writes are on: an OAuth client may ask for write access, which the owner grants on the consent page.
  expect(challenge).toContain("mcp:read mcp:write");
  expect(await anonymous.text()).not.toContain("sigma");

  const resource = await request.get("/.well-known/oauth-protected-resource/api/mcp");
  expect(resource.status()).toBe(200);
  const resourceDocument = (await resource.json()) as { authorization_servers: string[]; scopes_supported: string[] };
  expect(resourceDocument.scopes_supported).toContain("mcp:read");
  expect(resourceDocument.authorization_servers).toHaveLength(1);
  const server = await request.get("/.well-known/oauth-authorization-server");
  expect(server.status()).toBe(200);
  expect(await server.json()).toMatchObject({ code_challenge_methods_supported: ["S256"] });
});

test("an assistant with a read token reads the broadcasts and one broadcast as the broadcast pages build them", async ({ page, request }) => {
  await signIn(page, "/account/mcp");
  const token = await issueToken(page, "Broadcast reader", false);
  expect(token).toBeDefined();
  if (token === undefined) return;

  // Other specs send broadcasts meanwhile: look only at the seeded one.
  const list = (await callTool(request, token, "list_broadcasts", { limit: 100 })) as {
    total: number;
    broadcasts: { id: string; title: string; origin: string; originClient: string | null; sentBy: string | null }[];
  };
  expect(list.total).toBeGreaterThanOrEqual(1);
  expect(list.broadcasts.find((broadcast) => broadcast.id === MCP_BROADCAST.id)).toMatchObject({
    title: MCP_BROADCAST.title,
    origin: "mcp",
    originClient: MCP_BROADCAST.client,
    sentBy: OWNER_EMAIL,
  });

  const detail = (await callTool(request, token, "get_broadcast", { id: MCP_BROADCAST.id })) as { title: string; body: string; sends: unknown[] };
  expect(detail).toMatchObject({ title: MCP_BROADCAST.title, body: MCP_BROADCAST.body, sends: [] });

  const unknown = await callRaw(request, token, "get_broadcast", { id: "00000000-0000-4000-8000-0000000000ff" });
  expect(unknown.result?.isError).toBe(true);
  expect(unknown.result?.content[0]?.text).toContain("list_broadcasts");
});

test("a revoked token stops working only after the owner confirms the revoke", async ({ page, request }) => {
  await signIn(page, "/account/mcp");
  const name = "Revoked assistant";
  const token = await issueToken(page, name, false);
  expect(token).toBeDefined();
  if (token === undefined) return;
  await callTool(request, token, "get_inbox");

  await page.goto("/account/mcp");
  const revoke = page.getByRole("button", { name: `Revoke: ${name}` });
  // Cancel closes the confirmation and the token keeps working.
  await revoke.click();
  const confirm = page.getByRole("dialog", { name: `Revoke ${name}?` });
  await expect(confirm).toContainText("The assistant using this token loses access at once. This cannot be undone.");
  await confirm.getByRole("button", { name: "Cancel" }).click();
  await expect(confirm).toHaveCount(0);
  await callTool(request, token, "get_inbox");

  await revoke.click();
  await confirm.getByRole("button", { name: "Revoke", exact: true }).click();
  await expect(revoke).toHaveCount(0);
  const refused = await request.post("/api/mcp", {
    headers: { authorization: `Bearer ${token}`, accept: "application/json, text/event-stream", "mcp-protocol-version": "2025-06-18" },
    data: { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "get_inbox", arguments: {} } },
    maxRedirects: 0,
  });
  expect(refused.status()).toBe(401);
});

test("an assistant with a write token answers an entry as the inbox does: one issue, sent; a read token cannot", async ({ page, request }) => {
  await signIn(page, "/settings");
  await submitRepository(page, ANSWERED_PROJECT);
  await expect(page.getByRole("status").first()).toContainText(`${ANSWERED_PROJECT} is now watched.`);
  await scanUntilSettled(page, [ANSWERED_PROJECT]);

  const readToken = await issueToken(page, "Reading assistant", false);
  const writeToken = await issueToken(page, "Deciding assistant", true);
  expect(readToken).toBeDefined();
  expect(writeToken).toBeDefined();
  if (readToken === undefined || writeToken === undefined) return;

  const inbox = (await callTool(request, writeToken, "get_inbox")) as { entries: EntryAnswer[] };
  const entry = inbox.entries.find((candidate) => candidate.project === ANSWERED_PROJECT);
  expect(entry?.id).toBe("oq-tau-1");
  const args = { project: ANSWERED_PROJECT, entry: entry?.id, text: entry?.text, answer: "yes", note: "Take the hosted one." };

  await addRoutine(page, ANSWERED_PROJECT, ANSWER_TRIGGER);
  const refused = await callRaw(request, readToken, "answer_entry", args);
  expect(refused.error?.message ?? refused.result?.content[0]?.text).toContain("answer_entry");

  const sent = await callRaw(request, writeToken, "answer_entry", args);
  expect(sent.result?.isError ?? false).toBe(false);
  expect(JSON.parse(sent.result?.content[0]?.text ?? "{}")).toMatchObject({ answer: "yes", issueNumber: 1, alreadyAnswered: false });
  const again = await callRaw(request, writeToken, "answer_entry", { ...args, answer: "no" });
  expect(JSON.parse(again.result?.content[0]?.text ?? "{}")).toMatchObject({ answer: "yes", issueNumber: 1, alreadyAnswered: true });

  const created = await request.get(`http://127.0.0.1:${String(FAKE_FORGE_PORT)}/__issues/${ANSWERED_PROJECT}`);
  const issues = (await created.json()) as { title: string; body: string; labels: string[] }[];
  expect(issues).toHaveLength(1);
  expect(issues[0]?.labels).toEqual(["cockpit"]);
  expect(issues[0]?.body).toContain("> Take the hosted one.");
  // The answer wakes the project: its routine fires once for the issue.
  const fires = await request.get(`http://127.0.0.1:${String(FAKE_FORGE_PORT)}/__fires/${ANSWER_TRIGGER}`);
  expect(((await fires.json()) as { status: number }[]).map((fire) => fire.status)).toEqual([200]);

  await page.goto("/inbox");
  const row = inboxEntryRows(page).filter({ hasText: "Pick the tau-app search engine" });
  await expect(row).toContainText("Sent");
  await expect(row.getByRole("link", { name: "Yes · issue #1" })).toBeVisible();
});

interface RoadmapCard {
  readonly slug: string;
  readonly kind: string;
  readonly title: string;
  readonly done: number;
  readonly total: number;
  readonly pageUrl: string;
}

test("an assistant lists a project's roadmaps as the project page counts them and reads one as its page lists it", async ({ page, request, baseURL }) => {
  await signIn(page, "/settings");
  await submitRepository(page, ROADMAP_PROJECT);
  await expect(page.getByRole("status").first()).toContainText(`${ROADMAP_PROJECT} is now watched.`);
  await scanUntilSettled(page, [ROADMAP_PROJECT]);
  const token = await issueToken(page, "Roadmap assistant", false);
  expect(token).toBeDefined();
  if (token === undefined) return;

  // The token page lists both roadmap tools in its tool list, at every width and theme.
  // The innermost section holding the heading: the tool list itself.
  const tools = shown(page.locator("section", { has: page.getByRole("heading", { name: "What an assistant can do" }) })).last();
  for (const size of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size);
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      await expect(tools.getByText("list_roadmaps", { exact: true })).toBeVisible();
      await expect(tools.getByText("get_roadmap", { exact: true })).toBeVisible();
      await expect(tools).toContainText("Read one with get_roadmap.");
    }
  }
  await captureEvidence(page, { name: "01-token-page-tools", target: () => tools });
  await page.setViewportSize({ width: 1280, height: 900 });

  const list = (await callTool(request, token, "list_roadmaps", { project: ROADMAP_PROJECT })) as { projects: { project: string; roadmaps: RoadmapCard[] }[] };
  expect(list.projects.map((project) => project.project)).toEqual([ROADMAP_PROJECT]);
  const cards = list.projects[0]?.roadmaps ?? [];
  expect(cards.map((card) => [card.slug, card.kind, card.done, card.total])).toEqual([
    ["ledger-v1", "active", 1, 3],
    ["ledger-v2", "queued", 0, 2],
  ]);
  expect(cards[0]?.pageUrl).toBe(`${String(baseURL)}/projects/${ROADMAP_PROJECT}/roadmaps/ledger-v1`);

  // The project page counts the active roadmap the same way.
  await page.goto(`/projects/${ROADMAP_PROJECT}?tab=roadmaps`);
  await expect(page.getByRole("region", { name: "Active roadmap" })).toContainText(`${String(cards[0]?.done)} of ${String(cards[0]?.total)} done`);

  // get_roadmap answers the items the roadmap page lists, in the same order; the page is the card's link.
  for (const card of cards) {
    const roadmap = (await callTool(request, token, "get_roadmap", { project: ROADMAP_PROJECT, slug: card.slug })) as {
      items: { id: string }[];
      fallback: string | null;
      done: number;
      total: number;
    };
    expect(roadmap.fallback).toBeNull();
    expect({ done: roadmap.done, total: roadmap.total }).toEqual({ done: card.done, total: card.total });
    await page.goto(card.pageUrl);
    await expect(page.getByRole("list", { name: "Roadmap items, in roadmap order" }).locator("[data-item-id]")).toHaveText(roadmap.items.map((item) => item.id), { timeout: 15_000 });
    await expect(page.getByRole("region", { name: "Overview" }).locator("[data-overview-progress]")).toContainText(`${String(card.done)} of ${String(card.total)} done`);
  }
});

interface PlanBoardColumn {
  readonly column: string;
  readonly title: string;
  readonly count: number;
  readonly roadmaps: readonly { readonly project: string; readonly slug: string; readonly pageUrl: string; readonly items: readonly { readonly id: string; readonly stage: string | null; readonly itemUrl: string }[] }[];
}

test("an assistant reads the Board column by column, as the Board page shows the project's cards", async ({ page, request, baseURL }) => {
  // ledger-app is watched and scanned by the roadmap test above; its queued roadmap is promoted only by the test below.
  await signIn(page, "/account/mcp");
  const token = await issueToken(page, "Board assistant", false);
  expect(token).toBeDefined();
  if (token === undefined) return;
  const tools = shown(page.locator("section", { has: page.getByRole("heading", { name: "What an assistant can do" }) })).last();
  await expect(tools.getByText("get_plan_board", { exact: true })).toBeVisible();

  const board = (await callTool(request, token, "get_plan_board", { project: ROADMAP_PROJECT })) as { filter: unknown; columns: PlanBoardColumn[] };
  expect(board.filter).toEqual({ project: ROADMAP_PROJECT, group: null });
  expect(board.columns.map((column) => [column.column, column.title, column.count, column.roadmaps.map((roadmap) => [roadmap.slug, ...roadmap.items.map((item) => item.id)])])).toEqual([
    ["backlog", "Backlog", 2, [["ledger-v2", "LV-1", "LV-2"]]],
    ["next", "Next", 0, []],
    ["sent", "Sent", 1, [["ledger-v1", "LG-3"]]],
    ["in_progress", "In progress", 1, [["ledger-v1", "LG-2"]]],
  ]);
  // LG-1 is done: off the board, like on the Board page.
  expect(board.columns.flatMap((column) => column.roadmaps.flatMap((roadmap) => roadmap.items.map((item) => item.id)))).not.toContain("LG-1");
  const inProgress = board.columns.find((column) => column.column === "in_progress")?.roadmaps[0];
  expect(inProgress?.items[0]?.stage).toBe("implement 1/2");
  expect(inProgress?.pageUrl).toBe(`${String(baseURL)}/projects/${ROADMAP_PROJECT}/roadmaps/ledger-v1`);
  expect(inProgress?.items[0]?.itemUrl).toBe(`${String(baseURL)}/projects/${ROADMAP_PROJECT}/roadmaps/ledger-v1#item-LG-2`);

  // The Board page shows the same cards under the same roadmaps in every column, and none of this project elsewhere.
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/plan");
  for (const column of board.columns) {
    const region = boardColumnByKey(page, column.column);
    await expect(region.locator(`[data-roadmap-group^="${ROADMAP_PROJECT}#"]`)).toHaveCount(column.roadmaps.length);
    for (const roadmap of column.roadmaps) {
      // Backlog's sections start folded and render their cards once opened.
      const section = roadmapSection(region, ROADMAP_PROJECT, roadmap.slug);
      await openSection(section);
      await expectCardIds(section, roadmap.items.map((item) => item.id));
    }
  }
});

test("an assistant with a write token promotes a queued roadmap as the Promote button does; a read token cannot", async ({ page, request }) => {
  // The roadmap project is watched by the previous test of this serial file.
  await signIn(page, `/projects/${ROADMAP_PROJECT}/roadmaps/ledger-v2`);
  const readToken = await issueToken(page, "Promote reader", false);
  const writeToken = await issueToken(page, "Promote writer", true);
  expect(readToken).toBeDefined();
  expect(writeToken).toBeDefined();
  if (readToken === undefined || writeToken === undefined) return;
  const tools = shown(page.locator("section", { has: page.getByRole("heading", { name: "What an assistant can do" }) })).last();
  await expect(tools.getByText("promote_roadmap", { exact: true })).toBeVisible();

  const refused = await callRaw(request, readToken, "promote_roadmap", { project: ROADMAP_PROJECT, slug: "ledger-v2" });
  expect(JSON.stringify(refused)).toContain("Tool promote_roadmap not found");

  // The page is open before the assistant promotes: its button still offers the promotion.
  const roadmapPath = `/projects/${ROADMAP_PROJECT}/roadmaps/ledger-v2`;
  await page.goto(roadmapPath);
  const wholeButton = page.getByRole("button", { name: "Promote the whole roadmap to work" });
  await expect(wholeButton).toBeVisible();

  const promoted = (await callTool(request, writeToken, "promote_roadmap", { project: ROADMAP_PROJECT, slug: "ledger-v2" })) as {
    issueNumber: number;
    alreadyPromoted: boolean;
    roadmap: { kind: string; openPromotions: { item: string | null; issueNumber: number }[] };
  };
  expect(promoted.alreadyPromoted).toBe(false);
  expect(promoted.roadmap.kind).toBe("queued");
  expect(promoted.roadmap.openPromotions).toContainEqual(expect.objectContaining({ item: null, issueNumber: promoted.issueNumber }));
  const number = String(promoted.issueNumber);

  // Pressing Promote on the page now finds the assistant's issue: already sent, nothing new.
  await wholeButton.click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Send" }).click();
  await expect(page.getByRole("link", { name: `Already sent · issue #${number}` })).toBeVisible();

  // After a reload the page shows the same open promotion, as after its own Promote.
  await page.reload();
  await expect(page.getByRole("link", { name: `Whole roadmap sent · issue #${number}` }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Promote/ })).toHaveCount(0);

  // A repeat over MCP returns the same issue.
  const again = (await callTool(request, writeToken, "promote_roadmap", { project: ROADMAP_PROJECT, slug: "ledger-v2" })) as { issueNumber: number; alreadyPromoted: boolean };
  expect(again).toMatchObject({ issueNumber: promoted.issueNumber, alreadyPromoted: true });
});
