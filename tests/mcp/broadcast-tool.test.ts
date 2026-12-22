import { ADMIN_ROLE } from "@softure-ai/auth";
import { getAuthOptions, grantRole } from "@softure-ai/auth/server";
import { createTestAccount } from "@softure-ai/auth/testing";
import { createMcpEndpoint, issueAccessToken } from "@softure-ai/mcp-access/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { findBroadcast, findBroadcasts, findSends } from "../../modules/projects/broadcasts.ts";
import { deleteRepository, findRepositories, insertRepository } from "../../modules/projects/queries.ts";
import { findReads } from "../../modules/projects/reads.ts";
import config from "../../softure.config.ts";
import { parseBroadcastMarker } from "../../src/broadcast/broadcast-marker.ts";
import { buildBroadcastView, toWatchedIssues, type BroadcastView } from "../../src/broadcast/build-broadcast-view.ts";
import { createForgeClient } from "../../src/forge/client.ts";
import { sendBroadcastAsAccount } from "../../src/mcp/broadcast-as-account.ts";
import { retryAsAccount } from "../../src/mcp/retry-as-account.ts";
import { createCockpitServerFactory } from "../../src/mcp/cockpit-server.ts";
import { MCP_TOOL_NAMES } from "../../src/mcp/tool-catalog.ts";
import { TEST_FORGE_API } from "../support/fake-forge-routes.ts";
import { createMemoryForges, type MemoryForges } from "../support/memory-forge.ts";
import { createTestContext, TEST_START, type TestContext } from "../support/test-context.ts";
import { FIXTURE_READER } from "./cockpit-fixture.ts";

const PROJECTS = ["example-org/alpha-app", "example-org/beta-app"] as const;
const [ALPHA, BETA] = PROJECTS;
const REQUEST_ID = "6a0f2c1e-8b3d-4c5e-9f70-1a2b3c4d5e6f";
const APP_ORIGIN = "https://cockpit.example.test";

/** The test the tool writes through: its database and its memory forges. */
let target: { ctx: TestContext; forges: MemoryForges } | null = null;

function getTarget(): { ctx: TestContext; forges: MemoryForges; client: ReturnType<typeof createForgeClient> } {
  if (target === null) throw new Error("no test target");
  return { ...target, client: createForgeClient({ token: "test-token", baseUrl: TEST_FORGE_API, fetch: target.forges.fetch }) };
}

/** The broadcast as the detail page's loader builds it, from the test database (no routine fires recorded here). */
async function readStoredBroadcast(id: string): Promise<BroadcastView | null> {
  const { ctx } = getTarget();
  const [broadcast, sends, repositories, reads] = await Promise.all([findBroadcast(ctx.db, id), findSends(ctx.db, id), findRepositories(ctx.db), findReads(ctx.db)]);
  if (!broadcast.ok || !sends.ok || !repositories.ok || !reads.ok) throw new Error("readStoredBroadcast failed");
  return broadcast.value === null ? null : buildBroadcastView(broadcast.value, sends.value, toWatchedIssues(repositories.value, reads.value));
}

const createServer = createCockpitServerFactory({
  reader: { ...FIXTURE_READER, readBroadcast: readStoredBroadcast },
  answer: () => Promise.reject(new Error("answer: not used here")),
  promote: () => Promise.reject(new Error("promote: not used here")),
  send: (request) => {
    const { ctx, client } = getTarget();
    return sendBroadcastAsAccount({ db: ctx.db, client, clock: ctx.clock, request, wake: null });
  },
  retry: (request) => {
    const { ctx, client } = getTarget();
    return retryAsAccount({ context: { db: ctx.db, clock: ctx.clock, config }, client, request, wake: null });
  },
  appOrigin: APP_ORIGIN,
  buildInfo: () => ({ release: "v0.0.0-test", commit: null, builtAt: null, startedAt: TEST_START.toISOString() }),
});
const endpoint = createMcpEndpoint({ createServer });

let rpcId = 0;

function rpc(token: string, method: string, params: Record<string, unknown> = {}): Request {
  rpcId += 1;
  return new Request("http://localhost:3000/api/mcp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "mcp-protocol-version": "2025-06-18",
      "cf-connecting-ip": "198.18.0.9",
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: rpcId, method, params }),
  });
}

/** The JSON-RPC result of an answer, plain JSON or one SSE `message` event. */
async function readResult(response: Response): Promise<Record<string, unknown>> {
  const text = await response.text();
  const json = text.startsWith("{") ? text : (text.split("\n").find((line) => line.startsWith("data:")) ?? "").slice(5);
  const message = JSON.parse(json) as { result?: Record<string, unknown>; error?: unknown };
  if (message.result === undefined) {
    throw new Error(`readResult: no result in ${text}`);
  }
  return message.result;
}

function readText(result: Record<string, unknown>): string {
  const [content] = result.content as { text: string }[];
  return content?.text ?? "";
}

describe("the send_broadcast MCP tool", () => {
  let ctx: TestContext;
  let forges: MemoryForges;
  let readToken: string;
  let writeToken: string;

  beforeEach(async () => {
    ctx = await createTestContext();
    forges = createMemoryForges(PROJECTS, () => ctx.clock.now());
    target = { ctx, forges };
    for (const fullName of PROJECTS) {
      await insertRepository(ctx.db, { key: fullName, fullName, defaultBranch: "main", hasState: true, missingPermissions: [], checkedAt: TEST_START });
    }
    const account = await createTestAccount(ctx.database.db, {
      email: "owner@example.com",
      // The password changed before the token was issued, or the token counts as ended (on the test clock).
      createdAt: new Date(ctx.clock.now().getTime() - 60_000),
      password: "correct horse battery staple",
      scrypt: getAuthOptions(config).password.scrypt,
    });
    const read = await issueAccessToken(ctx, { userId: account.id, name: "Reading assistant", canWrite: false });
    const write = await issueAccessToken(ctx, { userId: account.id, name: "Example Assistant", canWrite: true });
    if (!read.ok || !write.ok) throw new Error("issueAccessToken failed");
    readToken = read.value.token;
    writeToken = write.value.token;
  });

  afterEach(async () => {
    target = null;
    await ctx.database.close();
  });

  function send(token: string, args: Record<string, unknown>) {
    return endpoint(ctx, rpc(token, "tools/call", { name: MCP_TOOL_NAMES.sendBroadcast, arguments: args }));
  }

  const BUMP = { title: "Bump the skills package", body: "Bump `@softure-ai/skills` and run the doctor.", projects: [ALPHA, BETA], requestId: REQUEST_ID };

  /** Every issue in every project, and the forge's writes. */
  function issueCount(): number {
    return PROJECTS.reduce((total, fullName) => total + forges.get(fullName).issues.length, 0);
  }

  async function storedBroadcasts() {
    const broadcasts = await findBroadcasts(ctx.db);
    if (!broadcasts.ok) throw new Error("findBroadcasts failed");
    return broadcasts.value;
  }

  it("sends through the panel's rule: one cockpit issue per project, marked as ordered over MCP by the token's client", async () => {
    const result = await readResult(await send(writeToken, BUMP));
    expect(result.isError ?? false).toBe(false);
    expect(JSON.parse(readText(result))).toEqual({
      broadcastId: REQUEST_ID,
      url: `${APP_ORIGIN}/broadcast/${REQUEST_ID}`,
      projects: [
        { project: ALPHA, state: "sent", issueNumber: 1, issueUrl: forges.get(ALPHA).issueUrl(1) },
        { project: BETA, state: "sent", issueNumber: 1, issueUrl: forges.get(BETA).issueUrl(1) },
      ],
      message: "Sent to 2 of 2 projects; 0 failed, 0 in progress.",
    });
    for (const fullName of PROJECTS) {
      const issues = forges.get(fullName).issues;
      expect(issues).toHaveLength(1);
      expect(issues[0]?.labels).toEqual(["cockpit"]);
      expect(issues[0]?.title).toBe("COCKPIT command: Bump the skills package");
      expect(issues[0]?.body).toContain("**owner** sends this cockpit command to the project:");
      expect(parseBroadcastMarker(issues[0]?.body ?? "")?.id).toBe(REQUEST_ID);
    }
    expect(await storedBroadcasts()).toMatchObject([
      { id: REQUEST_ID, title: "Bump the skills package", sentByName: "owner@example.com", origin: "mcp", originClient: "Example Assistant" },
    ]);
  });

  it("continues the same broadcast for the same requestId and creates no second issue", async () => {
    await readResult(await send(writeToken, BUMP));
    const again = await readResult(await send(writeToken, { ...BUMP, title: "Another title" }));
    expect(again.isError ?? false).toBe(false);
    expect(JSON.parse(readText(again))).toMatchObject({ broadcastId: REQUEST_ID, projects: [{ state: "sent", issueNumber: 1 }, { state: "sent", issueNumber: 1 }] });
    expect(issueCount()).toBe(2);
    expect((await storedBroadcasts()).map((row) => [row.id, row.title])).toEqual([[REQUEST_ID, "Bump the skills package"]]);
  });

  it("makes a broadcast id when the call names none and returns it", async () => {
    const result = await readResult(await send(writeToken, { ...BUMP, requestId: undefined, projects: [ALPHA] }));
    const answer = JSON.parse(readText(result)) as { broadcastId: string; url: string };
    expect(answer.broadcastId).toMatch(/^[0-9a-f-]{36}$/);
    expect(answer.url).toBe(`${APP_ORIGIN}/broadcast/${answer.broadcastId}`);
    expect((await storedBroadcasts()).map((row) => row.id)).toEqual([answer.broadcastId]);
  });

  it.each([
    ["an unwatched project", { projects: [ALPHA, "example-org/omega-app"] }, "A picked project is no longer watched. Reload and try again."],
    ["a malformed project name", { projects: ["not a name"] }, "Name the project as owner/name, as get_overview lists it."],
    ["no project", { projects: [] }, "Pick at least one project."],
    ["a title over the limit", { title: "x".repeat(201) }, "The title is longer than 200 characters."],
    ["a message over the limit", { body: "x".repeat(10_001) }, "The message is longer than 10000 characters."],
    ["an empty title", { title: "  " }, "Write a title."],
  ])("refuses %s in the panel's words before any issue or row", async (_case, change, message) => {
    const result = await readResult(await send(writeToken, { ...BUMP, ...change }));
    expect(result).toMatchObject({ isError: true, content: [{ text: message }] });
    expect(issueCount()).toBe(0);
    expect(await storedBroadcasts()).toEqual([]);
  });

  it("refuses a read token and writes nothing", async () => {
    const response = await send(readToken, BUMP);
    expect(await response.text()).toContain("Tool send_broadcast not found");
    expect(forges.calls.filter((call) => call.method !== "GET")).toEqual([]);
    expect(await storedBroadcasts()).toEqual([]);
  });

  it("answers a project without the cockpit label as failed, with the panel's reason", async () => {
    forges.get(BETA).labels.delete("cockpit");
    const result = await readResult(await send(writeToken, BUMP));
    expect(JSON.parse(readText(result))).toMatchObject({
      projects: [
        { project: ALPHA, state: "sent", issueNumber: 1 },
        { project: BETA, state: "failed", reason: "The project has no cockpit label. Add the cockpit label in the repository, then retry." },
      ],
      message: "Sent to 1 of 2 projects; 1 failed, 0 in progress.",
    });
    const sends = await findSends(ctx.db, REQUEST_ID);
    expect(sends.ok && sends.value.map((row) => [row.repositoryKey, row.status]).sort()).toEqual([
      [ALPHA, "sent"],
      [BETA, "failed"],
    ]);
  });

  it("lists the tool with its input schema in get_server_info to a write token", async () => {
    const result = await readResult(await endpoint(ctx, rpc(writeToken, "tools/call", { name: "get_server_info", arguments: {} })));
    const text = readText(result);
    expect(text).toContain(MCP_TOOL_NAMES.sendBroadcast);
    const info = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as { tools?: { name: string; inputSchema?: { properties?: object } }[] };
    const tool = info.tools?.find((candidate) => candidate.name === MCP_TOOL_NAMES.sendBroadcast);
    expect(Object.keys(tool?.inputSchema?.properties ?? {}).sort()).toEqual(["body", "projects", "requestId", "title"]);
  });
});

describe("the retry_broadcast_send MCP tool", () => {
  let ctx: TestContext;
  let forges: MemoryForges;
  let readToken: string;
  let writeToken: string;

  beforeEach(async () => {
    ctx = await createTestContext();
    forges = createMemoryForges(PROJECTS, () => ctx.clock.now());
    target = { ctx, forges };
    for (const fullName of PROJECTS) {
      await insertRepository(ctx.db, { key: fullName, fullName, defaultBranch: "main", hasState: true, missingPermissions: [], checkedAt: TEST_START });
    }
    const account = await createTestAccount(ctx.database.db, {
      email: "owner@example.com",
      createdAt: new Date(ctx.clock.now().getTime() - 60_000),
      password: "correct horse battery staple",
      scrypt: getAuthOptions(config).password.scrypt,
    });
    const read = await issueAccessToken(ctx, { userId: account.id, name: "Reading assistant", canWrite: false });
    const write = await issueAccessToken(ctx, { userId: account.id, name: "Example Assistant", canWrite: true });
    if (!read.ok || !write.ok) throw new Error("issueAccessToken failed");
    readToken = read.value.token;
    writeToken = write.value.token;
  });

  afterEach(async () => {
    target = null;
    await ctx.database.close();
  });

  function call(token: string, name: string, args: Record<string, unknown>) {
    return endpoint(ctx, rpc(token, "tools/call", { name, arguments: args }));
  }

  function retry(token: string, args: Record<string, unknown>) {
    return call(token, MCP_TOOL_NAMES.retryBroadcastSend, args);
  }

  /** A broadcast to both projects in which BETA failed for a missing label. */
  async function sendWithFailedBeta(): Promise<void> {
    forges.get(BETA).labels.delete("cockpit");
    const sent = await readResult(await call(writeToken, MCP_TOOL_NAMES.sendBroadcast, { title: "Bump the skills package", body: "Bump it.", projects: [ALPHA, BETA], requestId: REQUEST_ID }));
    expect(JSON.parse(readText(sent))).toMatchObject({ projects: [{ state: "sent" }, { state: "failed" }] });
    forges.get(BETA).labels.add("cockpit");
  }

  /** The answer's JSON from between the untrusted-data markers. */
  function readWrapped(result: Record<string, unknown>): unknown {
    const text = readText(result);
    return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  }

  async function storedStates() {
    const sends = await findSends(ctx.db, REQUEST_ID);
    if (!sends.ok) throw new Error("findSends failed");
    return Object.fromEntries(sends.value.map((send) => [send.repositoryKey, send.status]));
  }

  it("retries a failed project's send once and answers its send as get_broadcast shows it", async () => {
    await sendWithFailedBeta();

    const result = await readResult(await retry(writeToken, { broadcastId: REQUEST_ID, project: BETA }));
    expect(result.isError ?? false).toBe(false);
    expect(readText(result).startsWith("<<<cockpit:untrusted-data>>>")).toBe(true);
    expect(readWrapped(result)).toEqual({
      broadcastId: REQUEST_ID,
      project: BETA,
      watched: true,
      state: "sent",
      issue: { number: 1, url: forges.get(BETA).issueUrl(1) },
      failure: null,
      failedAt: null,
      dispatch: null,
      routineFires: [],
      canRetryFire: false,
    });
    expect(forges.get(BETA).issues).toHaveLength(1);
    expect(parseBroadcastMarker(forges.get(BETA).issues[0]?.body ?? "")?.id).toBe(REQUEST_ID);
    expect(forges.get(ALPHA).issues).toHaveLength(1);
    expect(await storedStates()).toEqual({ [ALPHA]: "sent", [BETA]: "sent" });

    // The same retry again is refused in the panel's words and creates no second issue.
    const again = await readResult(await retry(writeToken, { broadcastId: REQUEST_ID, project: BETA }));
    expect(again).toMatchObject({ isError: true, content: [{ text: "This project already has its issue or its workflow run, so there is nothing to retry." }] });
    expect(forges.get(BETA).issues).toHaveLength(1);
  });

  it("answers a project that fails again as failed, with the panel's reason", async () => {
    await sendWithFailedBeta();
    forges.get(BETA).labels.delete("cockpit");
    const result = await readResult(await retry(writeToken, { broadcastId: REQUEST_ID, project: BETA }));
    expect(result.isError ?? false).toBe(false);
    expect(readWrapped(result)).toMatchObject({
      project: BETA,
      state: "failed",
      issue: null,
      failure: { code: "label_missing", text: "The project has no cockpit label. Add the cockpit label in the repository, then retry." },
    });
    expect(forges.get(BETA).issues).toHaveLength(0);
  });

  it.each([
    ["a project already sent", { project: ALPHA }, "This project already has its issue or its workflow run, so there is nothing to retry."],
    ["a project the broadcast did not go to", { project: "example-org/omega-app" }, "This broadcast did not go to that project."],
    ["an unknown broadcast", { broadcastId: "0b1c2d3e-4f50-4617-8899-aabbccddeeff" }, "This broadcast does not exist."],
    ["a malformed project name", { project: "not a name" }, "Name the project as owner/name, as get_overview lists it."],
  ])("refuses %s in the panel's words and creates no issue", async (_case, change, message) => {
    await sendWithFailedBeta();
    const before = forges.calls.filter((entry) => entry.method !== "GET").length;
    const result = await readResult(await retry(writeToken, { broadcastId: REQUEST_ID, project: BETA, ...change }));
    expect(result).toMatchObject({ isError: true, content: [{ text: message }] });
    expect(forges.calls.filter((entry) => entry.method !== "GET")).toHaveLength(before);
    expect(await storedStates()).toEqual({ [ALPHA]: "sent", [BETA]: "failed" });
  });

  it("refuses a project no longer watched, says so, and reaches no forge", async () => {
    await sendWithFailedBeta();
    await deleteRepository(ctx.db, BETA);
    const before = forges.calls.length;
    const result = await readResult(await retry(writeToken, { broadcastId: REQUEST_ID, project: BETA }));
    expect(result).toMatchObject({
      isError: true,
      content: [{ text: "COCKPIT no longer watches this project, so nothing can be retried there. Watch it again to retry." }],
    });
    expect(forges.calls).toHaveLength(before);
    expect(await storedStates()).toEqual({ [ALPHA]: "sent", [BETA]: "failed" });
  });

  it("refuses a broadcast id that is not a UUID before the rule runs", async () => {
    const result = await readResult(await retry(writeToken, { broadcastId: "not-a-uuid", project: BETA }));
    expect(result.isError).toBe(true);
    expect(forges.calls).toEqual([]);
  });

  /** A write token for a second account, an admin or a plain teammate. */
  async function issueTeammateToken(isAdmin: boolean): Promise<string> {
    const teammate = await createTestAccount(ctx.database.db, {
      email: "teammate@example.com",
      createdAt: new Date(ctx.clock.now().getTime() - 60_000),
      password: "correct horse battery staple",
      scrypt: getAuthOptions(config).password.scrypt,
    });
    if (isAdmin) {
      const granted = await grantRole(ctx, { userId: teammate.id, role: ADMIN_ROLE });
      if (!granted.ok) throw new Error("grantRole failed");
    }
    const token = await issueAccessToken(ctx, { userId: teammate.id, name: "Teammate assistant", canWrite: true });
    if (!token.ok) throw new Error("issueAccessToken failed");
    return token.value.token;
  }

  it("refuses a teammate's retry of another member's broadcast and creates no issue", async () => {
    await sendWithFailedBeta();
    const teammateToken = await issueTeammateToken(false);
    const before = forges.calls.filter((entry) => entry.method !== "GET").length;
    const result = await readResult(await retry(teammateToken, { broadcastId: REQUEST_ID, project: BETA }));
    expect(result).toMatchObject({
      isError: true,
      content: [{ text: "Only the person who sent this broadcast or an admin can retry its sends; a workflow run only an admin." }],
    });
    expect(forges.calls.filter((entry) => entry.method !== "GET")).toHaveLength(before);
    expect(await storedStates()).toEqual({ [ALPHA]: "sent", [BETA]: "failed" });
  });

  it("lets an admin retry another member's broadcast", async () => {
    await sendWithFailedBeta();
    const adminToken = await issueTeammateToken(true);
    const result = await readResult(await retry(adminToken, { broadcastId: REQUEST_ID, project: BETA }));
    expect(result.isError ?? false).toBe(false);
    expect(readWrapped(result)).toMatchObject({ project: BETA, state: "sent" });
    expect(forges.get(BETA).issues).toHaveLength(1);
    expect(await storedStates()).toEqual({ [ALPHA]: "sent", [BETA]: "sent" });
  });

  it("refuses a read token and writes nothing", async () => {
    await sendWithFailedBeta();
    const before = forges.calls.filter((entry) => entry.method !== "GET").length;
    const response = await retry(readToken, { broadcastId: REQUEST_ID, project: BETA });
    expect(await response.text()).toContain("Tool retry_broadcast_send not found");
    expect(forges.calls.filter((entry) => entry.method !== "GET")).toHaveLength(before);
    expect(await storedStates()).toEqual({ [ALPHA]: "sent", [BETA]: "failed" });
  });
});
