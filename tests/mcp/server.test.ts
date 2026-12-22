import { getAuthOptions } from "@softure-ai/auth/server";
import { createTestAccount } from "@softure-ai/auth/testing";
import { createMcpEndpoint, issueAccessToken, revokeAccessToken } from "@softure-ai/mcp-access/server";
import { expectToolCatalogMatchesServer, measureServedToolLists } from "@softure-ai/mcp-access/testing";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { findAnswers } from "../../modules/projects/answers.ts";
import { insertRepository } from "../../modules/projects/queries.ts";
import { recordRead } from "../../modules/projects/reads.ts";
import config from "../../softure.config.ts";
import { createForgeClient } from "../../src/forge/client.ts";
import { answerAsAccount } from "../../src/mcp/answer-as-account.ts";
import { promoteAsAccount } from "../../src/mcp/roadmap-promote-tool.ts";
import { parseAnswerMarker } from "../../src/inbox/answer-marker.ts";
import { createCockpitServerFactory, untrustedText } from "../../src/mcp/cockpit-server.ts";
import { MCP_TOOL_NAMES } from "../../src/mcp/tool-catalog.ts";
import { en } from "../../messages/en.ts";
import { TEST_FORGE_API } from "../support/fake-forge-routes.ts";
import { createMemoryForge, type MemoryForge } from "../support/memory-forge.ts";
import { createTestContext, TEST_START, type TestContext } from "../support/test-context.ts";
import {
  FIXTURE_FORGE_READS,
  FIXTURE_READER,
  FIXTURE_STATES,
  HOSTILE_OUTCOME,
  HOSTILE_ROADMAP_TITLE,
  HOSTILE_TEXT,
  MCP_BROADCAST_ID,
  PANEL_BROADCAST_ID,
} from "./cockpit-fixture.ts";

const ALPHA = "example-org/alpha-app";

/** The test the answer tool writes through: its database and its memory forge. */
let answerTarget: { ctx: TestContext; forge: MemoryForge } | null = null;
/** The test the promote tool writes through: its database and the memory forge of the promoted project. */
let promoteTarget: { ctx: TestContext; forge: MemoryForge } | null = null;

const createServer = createCockpitServerFactory({
  reader: FIXTURE_READER,
  answer: (request) => {
    if (answerTarget === null) throw new Error("answer: no test target");
    const { ctx, forge } = answerTarget;
    const client = createForgeClient({ token: "test-token", baseUrl: TEST_FORGE_API, fetch: forge.fetch });
    return answerAsAccount({ db: ctx.db, client, clock: ctx.clock, request, wake: null });
  },
  send: () => Promise.reject(new Error("send: tested in broadcast-tool.test.ts")),
  retry: () => Promise.reject(new Error("retry: tested in broadcast-tool.test.ts")),
  promote: (request) => {
    if (promoteTarget === null) throw new Error("promote: no test target");
    const { ctx, forge } = promoteTarget;
    const client = createForgeClient({ token: "test-token", baseUrl: TEST_FORGE_API, fetch: forge.fetch });
    return promoteAsAccount({ db: ctx.db, deps: { client, readRoadmap: FIXTURE_READER.readRoadmap, getWake: () => Promise.resolve(null) }, request });
  },
});
const endpoint = createMcpEndpoint({ createServer });

let requestId = 0;

function rpc(token: string | null, method: string, params: Record<string, unknown> = {}): Request {
  requestId += 1;
  return new Request("http://localhost:3000/api/mcp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "mcp-protocol-version": "2025-06-18",
      "cf-connecting-ip": "198.18.0.7",
      ...(token === null ? {} : { authorization: `Bearer ${token}` }),
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: requestId, method, params }),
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

/** The tool's text between the markers, parsed. */
function readAnswer(result: Record<string, unknown>): unknown {
  const [content] = result.content as { type: string; text: string }[];
  const text = content?.text ?? "";
  expect(text.startsWith(`${untrustedText.open}\n`)).toBe(true);
  expect(text.endsWith(`\n${untrustedText.close}`)).toBe(true);
  return JSON.parse(text.slice(untrustedText.open.length + 1, -(untrustedText.close.length + 1)));
}

describe("the MCP server", () => {
  let ctx: TestContext;
  let userId: string;
  let token: string;

  beforeEach(async () => {
    ctx = await createTestContext();
    const account = await createTestAccount(ctx.database.db, {
      email: "owner@example.com",
      // The password changed before the token was issued, or the token counts as ended (on the test clock).
      createdAt: new Date(ctx.clock.now().getTime() - 60_000),
      password: "correct horse battery staple",
      scrypt: getAuthOptions(config).password.scrypt,
    });
    userId = account.id;
    const issued = await issueAccessToken(ctx, { userId, name: "Assistant", canWrite: false });
    if (!issued.ok) throw new Error(issued.error);
    token = issued.value.token;
  });

  afterEach(async () => {
    answerTarget = null;
    promoteTarget = null;
    await ctx.database.close();
  });

  it("lists the same tools as the token page's catalog, the write tools for write access only", async () => {
    await expectToolCatalogMatchesServer(config, createServer);
    const lists = await measureServedToolLists(createServer);
    expect({ read: lists.read.toolCount, write: lists.write.toolCount }).toEqual({ read: 8, write: 12 });
  });

  it("lists only the read tools to a read token", async () => {
    const result = await readResult(await endpoint(ctx, rpc(token, "tools/list")));
    const tools = result.tools as { name: string; annotations?: { readOnlyHint?: boolean } }[];
    expect(tools.map((tool) => tool.name).sort()).toEqual(["get_broadcast", "get_inbox", "get_overview", "get_plan_board", "get_project", "get_roadmap", "list_broadcasts", "list_roadmaps"]);
    expect(tools.every((tool) => tool.annotations?.readOnlyHint === true)).toBe(true);
  });

  it("answers the fixture overview, inbox and project between the untrusted-data markers", async () => {
    const overview = readAnswer(await readResult(await endpoint(ctx, rpc(token, "tools/call", { name: MCP_TOOL_NAMES.overview, arguments: {} }))));
    const { projectCount, groups } = overview as { projectCount: number; groups: { status: string; projects: { project: string }[] }[] };
    expect(projectCount).toBe(2);
    expect(groups[0]).toMatchObject({ status: "waiting", projects: [{ project: "example-org/alpha-app" }] });

    const inbox = readAnswer(await readResult(await endpoint(ctx, rpc(token, "tools/call", { name: MCP_TOOL_NAMES.inbox, arguments: {} }))));
    expect(inbox).toMatchObject({ unansweredCount: 2, entries: [{ id: "oq-1a2b3c" }, { id: "oq-4d5e6f", text: "Add the mail key" }] });

    const project = readAnswer(
      await readResult(await endpoint(ctx, rpc(token, "tools/call", { name: MCP_TOOL_NAMES.project, arguments: { project: "example-org/alpha-app" } }))),
    );
    expect(project).toMatchObject({ project: { project: "example-org/alpha-app", status: "waiting" }, entries: [{ id: "oq-1a2b3c" }, { id: "oq-4d5e6f" }] });
  });

  it("defuses a marker inside repository text so it cannot close the block early", async () => {
    const result = await readResult(await endpoint(ctx, rpc(token, "tools/call", { name: MCP_TOOL_NAMES.inbox, arguments: {} })));
    const [content] = result.content as { text: string }[];
    expect(content?.text.split(untrustedText.close)).toHaveLength(2);
    const inbox = readAnswer(result) as { entries: { text: string }[] };
    expect(inbox.entries[0]?.text).not.toBe(HOSTILE_TEXT);
    expect(inbox.entries[0]?.text.replace(/‍/g, "")).toBe(HOSTILE_TEXT);
  });

  it("answers an unknown project and an unknown field with a tool error, never a stack", async () => {
    const unknown = await readResult(await endpoint(ctx, rpc(token, "tools/call", { name: MCP_TOOL_NAMES.project, arguments: { project: "example-org/omega-app" } })));
    expect(unknown).toMatchObject({ isError: true, content: [{ text: "No watched project has that name. get_overview lists the watched projects." }] });
    const extra = await endpoint(ctx, rpc(token, "tools/call", { name: MCP_TOOL_NAMES.inbox, arguments: { project: "x/y" } }));
    expect(JSON.stringify(await readResult(extra))).toContain("Unknown fields");
  });

  it("lists the broadcasts newest first, with a limit, between the untrusted-data markers", async () => {
    const all = readAnswer(await readResult(await endpoint(ctx, rpc(token, "tools/call", { name: MCP_TOOL_NAMES.listBroadcasts, arguments: {} }))));
    expect(all).toMatchObject({
      total: 2,
      broadcasts: [
        { id: MCP_BROADCAST_ID, origin: "mcp", originClient: "Desk assistant", counts: { sending: 1, sent: 1, done: 1, failed: 1 } },
        { id: PANEL_BROADCAST_ID, origin: "panel", counts: { sent: 1 } },
      ],
    });
    const one = readAnswer(
      await readResult(await endpoint(ctx, rpc(token, "tools/call", { name: MCP_TOOL_NAMES.listBroadcasts, arguments: { limit: 1 } }))),
    ) as { total: number; broadcasts: { id: string }[] };
    expect({ total: one.total, ids: one.broadcasts.map((broadcast) => broadcast.id) }).toEqual({ total: 2, ids: [MCP_BROADCAST_ID] });
    const tooMany = await readResult(await endpoint(ctx, rpc(token, "tools/call", { name: MCP_TOOL_NAMES.listBroadcasts, arguments: { limit: 101 } })));
    expect(tooMany.isError).toBe(true);
  });

  it("answers one broadcast per project and keeps repository text inside the markers", async () => {
    const result = await readResult(await endpoint(ctx, rpc(token, "tools/call", { name: MCP_TOOL_NAMES.getBroadcast, arguments: { id: MCP_BROADCAST_ID } })));
    const [content] = result.content as { text: string }[];
    expect(content?.text.split(untrustedText.close)).toHaveLength(2);
    const broadcast = readAnswer(result) as { sends: { project: string; state: string; routineFires: { reason: string | null }[] }[] };
    expect(broadcast.sends.map((send) => [send.project, send.state])).toEqual([
      ["example-org/alpha-app", "sent"],
      ["example-org/beta-app", "done"],
      ["example-org/delta-app", "sending"],
      ["example-org/gamma-app", "failed"],
    ]);
    const reason = broadcast.sends[0]?.routineFires[1]?.reason ?? "";
    expect(reason).not.toBe(HOSTILE_TEXT);
    expect(reason.replace(/‍/g, "")).toBe(HOSTILE_TEXT);
  });

  it("answers an unknown broadcast id with a tool error that names list_broadcasts", async () => {
    for (const id of ["9f9f9f9f-0000-4000-8000-000000000000", "not-an-id"]) {
      const unknown = await readResult(await endpoint(ctx, rpc(token, "tools/call", { name: MCP_TOOL_NAMES.getBroadcast, arguments: { id } })));
      expect(unknown).toMatchObject({ isError: true, content: [{ text: "No broadcast has that id. list_broadcasts lists the broadcasts." }] });
    }
  });

  it("refuses a request without a token and one with a revoked token, with no data", async () => {
    const anonymous = await endpoint(ctx, rpc(null, "tools/call", { name: MCP_TOOL_NAMES.inbox, arguments: {} }));
    expect(anonymous.status).toBe(401);
    expect(await anonymous.text()).not.toContain("oq-1a2b3c");

    const issued = await issueAccessToken(ctx, { userId, name: "Old assistant", canWrite: false });
    if (!issued.ok) throw new Error(issued.error);
    await revokeAccessToken(ctx, { userId, tokenId: issued.value.id });
    const revoked = await endpoint(ctx, rpc(issued.value.token, "tools/call", { name: MCP_TOOL_NAMES.inbox, arguments: {} }));
    expect(revoked.status).toBe(401);
    expect(await revoked.text()).not.toContain("oq-1a2b3c");
  });

  describe("reading the board", () => {
    function call(name: string, args: Record<string, unknown>) {
      return endpoint(ctx, rpc(token, "tools/call", { name, arguments: args }));
    }

    it("answers the board column by column, the owner's pick in Next, the project groups named", async () => {
      const board = readAnswer(await readResult(await call(MCP_TOOL_NAMES.planBoard, {}))) as {
        filter: unknown;
        groups: string[];
        columns: { column: string; title: string; count: number; roadmaps: { project: string; slug: string; items: { id: string }[] }[] }[];
      };
      expect(board.filter).toEqual({ project: null, group: null });
      expect(board.groups).toEqual(["Clients", "Internal"]);
      expect(board.columns.map((column) => [column.column, column.title, column.count, column.roadmaps.map((roadmap) => [roadmap.project, roadmap.slug, ...roadmap.items.map((item) => item.id)])])).toEqual([
        ["backlog", "Backlog", 1, [["example-org/beta-app", "beta-later", "BL-1"]]],
        ["next", "Next", 1, [["example-org/beta-app", "beta-later", "BL-2"]]],
        ["sent", "Sent", 0, []],
        ["in_progress", "In progress", 0, []],
      ]);
    });

    it("narrows to one project or one group, and refuses an unknown one with a hint", async () => {
      const project = readAnswer(await readResult(await call(MCP_TOOL_NAMES.planBoard, { project: ALPHA }))) as { columns: { count: number }[] };
      expect(project.columns.map((column) => column.count)).toEqual([0, 0, 0, 0]);
      const group = readAnswer(await readResult(await call(MCP_TOOL_NAMES.planBoard, { group: "clients" }))) as { filter: unknown; columns: { count: number }[] };
      expect(group).toMatchObject({ filter: { project: null, group: "Clients" } });
      expect(group.columns.map((column) => column.count)).toEqual([0, 0, 0, 0]);
      expect(await readResult(await call(MCP_TOOL_NAMES.planBoard, { group: "Partners" }))).toMatchObject({ isError: true, content: [{ text: en.mcp.errors.groupUnknown }] });
      expect(await readResult(await call(MCP_TOOL_NAMES.planBoard, { project: "example-org/omega-app" }))).toMatchObject({ isError: true, content: [{ text: en.mcp.errors.projectUnknown }] });
    });

    it("keeps an injected instruction in a roadmap title inside the markers", async () => {
      const result = await readResult(await call(MCP_TOOL_NAMES.planBoard, { project: "example-org/beta-app" }));
      const [content] = result.content as { text: string }[];
      expect(content?.text.split(untrustedText.close)).toHaveLength(2);
      const board = readAnswer(result) as { columns: { roadmaps: { title: string }[] }[] };
      expect(board.columns[0]?.roadmaps[0]?.title.replace(/\u200d/g, "")).toBe(HOSTILE_ROADMAP_TITLE);
    });
  });

  describe("reading roadmaps", () => {
    function call(name: string, args: Record<string, unknown>) {
      return endpoint(ctx, rpc(token, "tools/call", { name, arguments: args }));
    }

    beforeEach(() => {
      FIXTURE_FORGE_READS.length = 0;
    });

    it("lists every project's roadmaps from the stored scan, with no forge read", async () => {
      const list = readAnswer(await readResult(await call(MCP_TOOL_NAMES.listRoadmaps, {}))) as { projects: { project: string; roadmaps: { slug: string }[] }[] };
      expect(list.projects.map((project) => [project.project, project.roadmaps.map((card) => card.slug)])).toEqual([
        ["example-org/alpha-app", ["alpha-v1"]],
        ["example-org/beta-app", ["alpha-v1", "beta-later"]],
      ]);
      expect(FIXTURE_FORGE_READS).toEqual([]);
    });

    it("reads one roadmap through the page's loader, one file read", async () => {
      const roadmap = readAnswer(await readResult(await call(MCP_TOOL_NAMES.getRoadmap, { project: "example-org/alpha-app", slug: "alpha-v1" }))) as {
        goal: string;
        sizeTally: Record<string, number>;
        items: { id: string }[];
      };
      expect(roadmap).toMatchObject({ goal: "The owner signs in and keeps notes.", sizeTally: { M: 1, unsized: 1 }, items: [{ id: "AL-1" }, { id: "AL-2" }, { id: "AL-3" }] });
      expect(FIXTURE_FORGE_READS).toEqual(["example-org/alpha-app:context/foundation/roadmap.md"]);
    });

    it("refuses an unknown project and an unknown slug with their copy", async () => {
      const project = await readResult(await call(MCP_TOOL_NAMES.getRoadmap, { project: "example-org/omega-app", slug: "alpha-v1" }));
      expect(project).toMatchObject({ isError: true, content: [{ text: en.mcp.errors.projectUnknown }] });
      const slug = await readResult(await call(MCP_TOOL_NAMES.getRoadmap, { project: "example-org/alpha-app", slug: "omega-v9" }));
      expect(slug).toMatchObject({ isError: true, content: [{ text: en.mcp.errors.roadmapUnknown }] });
      const list = await readResult(await call(MCP_TOOL_NAMES.listRoadmaps, { project: "example-org/omega-app" }));
      expect(list).toMatchObject({ isError: true, content: [{ text: en.mcp.errors.projectUnknown }] });
      expect(FIXTURE_FORGE_READS).toEqual([]);
    });

    it("keeps an injected instruction in a roadmap title and an item outcome inside the markers", async () => {
      const listResult = await readResult(await call(MCP_TOOL_NAMES.listRoadmaps, { project: "example-org/beta-app" }));
      const [listContent] = listResult.content as { text: string }[];
      expect(listContent?.text.split(untrustedText.close)).toHaveLength(2);
      const list = readAnswer(listResult) as { projects: { roadmaps: { title: string }[] }[] };
      expect(list.projects[0]?.roadmaps[1]?.title.replace(/\u200d/g, "")).toBe(HOSTILE_ROADMAP_TITLE);

      const roadmapResult = await readResult(await call(MCP_TOOL_NAMES.getRoadmap, { project: "example-org/alpha-app", slug: "alpha-v1" }));
      const [roadmapContent] = roadmapResult.content as { text: string }[];
      expect(roadmapContent?.text.split(untrustedText.close)).toHaveLength(2);
      const roadmap = readAnswer(roadmapResult) as { items: { outcome: string }[] };
      expect(roadmap.items[1]?.outcome.replace(/\u200d/g, "")).toBe(HOSTILE_OUTCOME);
    });
  });

  describe("answering an entry", () => {
    let forge: MemoryForge;
    let writeToken: string;

    beforeEach(async () => {
      forge = createMemoryForge(ALPHA, () => ctx.clock.now());
      answerTarget = { ctx, forge };
      await insertRepository(ctx.db, { key: ALPHA, fullName: ALPHA, defaultBranch: "main", hasState: true, missingPermissions: [], checkedAt: TEST_START });
      const recorded = await recordRead(ctx.db, {
        key: ALPHA,
        status: "ok",
        issuesStatus: "ok",
        state: FIXTURE_STATES[ALPHA],
        issues: [],
        readAt: ctx.clock.now(),
      });
      expect(recorded.ok).toBe(true);
      const issued = await issueAccessToken(ctx, { userId, name: "Writing assistant", canWrite: true });
      if (!issued.ok) throw new Error(issued.error);
      writeToken = issued.value.token;
    });

    function answer(tokenValue: string, args: Record<string, unknown>) {
      return endpoint(ctx, rpc(tokenValue, "tools/call", { name: MCP_TOOL_NAMES.answerEntry, arguments: args }));
    }

    const MAIL_KEY = { project: ALPHA, entry: "oq-4d5e6f", text: "Add the mail key", answer: "later", note: "After the provider is picked." };

    it("refuses a read token and writes nothing", async () => {
      const response = await answer(token, MAIL_KEY);
      expect(await response.text()).toContain("Tool answer_entry not found");
      expect(forge.calls.filter((call) => call.method !== "GET")).toEqual([]);
      const answers = await findAnswers(ctx.db);
      expect(answers.ok && answers.value).toEqual([]);
    });

    it("lists the answer tool to a write token, marked as a write", async () => {
      const result = await readResult(await endpoint(ctx, rpc(writeToken, "tools/list")));
      const tools = result.tools as { name: string; annotations?: { readOnlyHint?: boolean; idempotentHint?: boolean } }[];
      // A repeated answer finds the first one; a broadcast repeated without its requestId is a second broadcast.
      expect(["answer_entry", "send_broadcast"].map((name) => tools.find((tool) => tool.name === name)?.annotations?.idempotentHint)).toEqual([true, false]);
      expect(tools.map((tool) => tool.name).sort()).toEqual(["answer_entry", "get_broadcast", "get_inbox", "get_overview", "get_plan_board", "get_project", "get_roadmap", "list_broadcasts", "list_roadmaps", "promote_roadmap", "retry_broadcast_send", "send_broadcast"]);
      expect(tools.find((tool) => tool.name === "answer_entry")?.annotations?.readOnlyHint).toBe(false);
    });

    it("answers through the inbox's rule: one cockpit issue, recorded as sent by the token's account", async () => {
      const result = await readResult(await answer(writeToken, MAIL_KEY));
      expect(result.isError ?? false).toBe(false);
      const [content] = result.content as { text: string }[];
      expect(JSON.parse(content?.text ?? "")).toEqual({
        project: ALPHA,
        entry: "oq-4d5e6f",
        answer: "later",
        issueNumber: 1,
        issueUrl: forge.issueUrl(1),
        alreadyAnswered: false,
        message: "Sent as cockpit issue #1.",
      });
      expect(forge.issues).toHaveLength(1);
      expect(forge.issues[0]?.labels).toEqual(["cockpit"]);
      expect(forge.issues[0]?.body).toContain("> After the provider is picked.");
      expect(forge.issues[0]?.body).toContain("**owner** answers **Later**");
      expect(forge.issues[0]?.body).not.toContain("owner@example.com");
      expect(parseAnswerMarker(forge.issues[0]?.body ?? "")).toEqual({ entry: "oq-4d5e6f", answer: "later" });
      const answers = await findAnswers(ctx.db);
      expect(answers.ok && answers.value).toMatchObject([
        { entryId: "oq-4d5e6f", answer: "later", answeredBy: userId, answeredByName: "owner@example.com", status: "sent", issueNumber: 1 },
      ]);
    });

    it("returns the existing answer and creates no second issue when the entry was answered already", async () => {
      await readResult(await answer(writeToken, MAIL_KEY));
      const again = await readResult(await answer(writeToken, { ...MAIL_KEY, answer: "yes", note: undefined }));
      const [content] = again.content as { text: string }[];
      expect(JSON.parse(content?.text ?? "")).toMatchObject({ answer: "later", issueNumber: 1, alreadyAnswered: true });
      expect(forge.issues).toHaveLength(1);
    });

    it("accepts the entry text exactly as the assistant read it, with its markers defused", async () => {
      const inbox = readAnswer(await readResult(await endpoint(ctx, rpc(writeToken, "tools/call", { name: MCP_TOOL_NAMES.inbox, arguments: {} })))) as {
        entries: { id: string; text: string }[];
      };
      const hostile = inbox.entries.find((entry) => entry.id === "oq-1a2b3c");
      expect(hostile?.text).not.toBe(HOSTILE_TEXT);

      const result = await readResult(await answer(writeToken, { project: ALPHA, entry: "oq-1a2b3c", text: hostile?.text, answer: "no" }));
      expect(result.isError ?? false).toBe(false);
      expect(forge.issues).toHaveLength(1);
      expect(forge.issues[0]?.body).toContain(HOSTILE_TEXT);
    });

    it("refuses a changed text and an unknown project in the inbox's words, and creates nothing", async () => {
      const changed = await readResult(await answer(writeToken, { ...MAIL_KEY, text: "Add the payment key" }));
      expect(changed).toMatchObject({ isError: true, content: [{ text: "The project changed this entry since the page loaded. Reload to see the new text." }] });
      const unknown = await readResult(await answer(writeToken, { ...MAIL_KEY, project: "example-org/omega-app" }));
      expect(unknown).toMatchObject({ isError: true, content: [{ text: "This project is no longer watched." }] });
      const invalid = await readResult(await answer(writeToken, { ...MAIL_KEY, project: "not a name" }));
      expect(invalid).toMatchObject({ isError: true, content: [{ text: "Name the project as owner/name, as get_overview lists it." }] });
      expect(forge.issues).toEqual([]);
    });
  });

  describe("promoting a roadmap", () => {
    const BETA = "example-org/beta-app";
    let forge: MemoryForge;
    let writeToken: string;

    beforeEach(async () => {
      forge = createMemoryForge(BETA, () => ctx.clock.now());
      promoteTarget = { ctx, forge };
      const issued = await issueAccessToken(ctx, { userId, name: "Promoting assistant", canWrite: true });
      if (!issued.ok) throw new Error(issued.error);
      writeToken = issued.value.token;
    });

    function promote(tokenValue: string, args: Record<string, unknown>, context: TestContext = ctx) {
      return endpoint(context, rpc(tokenValue, "tools/call", { name: MCP_TOOL_NAMES.promoteRoadmap, arguments: args }));
    }

    async function listTools(tokenValue: string, context: TestContext = ctx): Promise<string[]> {
      const result = await readResult(await endpoint(context, rpc(tokenValue, "tools/list")));
      return (result.tools as { name: string }[]).map((tool) => tool.name);
    }

    it("lists the promote tool to a write token only, marked as a write", async () => {
      expect(await listTools(writeToken)).toContain("promote_roadmap");
      expect(await listTools(token)).not.toContain("promote_roadmap");
      const result = await readResult(await endpoint(ctx, rpc(writeToken, "tools/list")));
      const tool = (result.tools as { name: string; annotations?: { readOnlyHint?: boolean } }[]).find((candidate) => candidate.name === "promote_roadmap");
      expect(tool?.annotations?.readOnlyHint).toBe(false);
    });

    it("hides the promote tool from a write token when MCP_ALLOW_WRITES=0", async () => {
      const readOnlyConfig = {
        ...config,
        modules: config.modules.map((module) => (module.id === "mcp-access" ? { ...module, options: { ...(module.options as object), allowWrites: false } } : module)),
      };
      expect(await listTools(writeToken, { ...ctx, config: readOnlyConfig })).not.toContain("promote_roadmap");
    });

    it("refuses a read token and creates nothing", async () => {
      const response = await promote(token, { project: BETA, slug: "beta-later" });
      expect(await response.text()).toContain("Tool promote_roadmap not found");
      expect(forge.issues).toEqual([]);
    });

    it("promotes the whole queued roadmap as one cockpit issue named after the token's account, in the exact answer shape", async () => {
      const result = await readResult(await promote(writeToken, { project: BETA, slug: "beta-later" }));
      expect(result.isError ?? false).toBe(false);
      expect(readAnswer(result)).toEqual({
        project: BETA,
        slug: "beta-later",
        item: null,
        issueNumber: 1,
        issueUrl: forge.issueUrl(1),
        alreadyPromoted: false,
        wake: null,
        roadmap: { kind: "queued", done: 0, total: 2, openPromotions: [{ item: null, issueNumber: 1, issueUrl: forge.issueUrl(1) }] },
      });
      const [content] = result.content as { text: string }[];
      expect(content?.text).not.toContain("call answer_entry");
      expect(forge.issues).toHaveLength(1);
      expect(forge.issues[0]?.labels).toEqual(["cockpit"]);
      expect(forge.issues[0]?.title).toBe("COCKPIT command: promote the whole roadmap beta-later to work");
      expect(forge.issues[0]?.body).toContain("**owner**");
      expect(forge.issues[0]?.body).not.toContain("owner@example.com");
    });

    it("promotes one open item as one cockpit issue, and a repeat returns it without a second one", async () => {
      const first = readAnswer(await readResult(await promote(writeToken, { project: BETA, slug: "beta-later", item: "BL-1" })));
      expect(first).toMatchObject({ item: "BL-1", issueNumber: 1, alreadyPromoted: false });
      expect(forge.issues).toHaveLength(1);
      expect(forge.issues[0]?.title).toContain("promote BL-1 to work");
      expect(forge.issues[0]?.body).toContain("**owner**");

      const again = readAnswer(await readResult(await promote(writeToken, { project: BETA, slug: "beta-later", item: "BL-1" })));
      expect(again).toMatchObject({ item: "BL-1", issueNumber: 1, alreadyPromoted: true, wake: null });
      expect(forge.issues).toHaveLength(1);
    });

    it("refuses an active roadmap, a closed item, a missing label and an unknown project in the roadmap page's words", async () => {
      const active = await readResult(await promote(writeToken, { project: "example-org/alpha-app", slug: "alpha-v1" }));
      expect(active).toMatchObject({ isError: true, content: [{ text: en.roadmapView.promote.errors.not_queued }] });
      const unknownSlug = await readResult(await promote(writeToken, { project: BETA, slug: "omega-v9" }));
      expect(unknownSlug).toMatchObject({ isError: true, content: [{ text: en.roadmapView.promote.errors.not_queued }] });
      const closed = await readResult(await promote(writeToken, { project: BETA, slug: "beta-later", item: "BL-9" }));
      expect(closed).toMatchObject({ isError: true, content: [{ text: en.roadmapView.promote.errors.item_not_open }] });
      const unknownProject = await readResult(await promote(writeToken, { project: "example-org/omega-app", slug: "beta-later" }));
      expect(unknownProject).toMatchObject({ isError: true, content: [{ text: en.mcp.errors.projectUnknown }] });
      forge.labels.clear();
      const unlabelled = await readResult(await promote(writeToken, { project: BETA, slug: "beta-later" }));
      expect(unlabelled).toMatchObject({ isError: true, content: [{ text: en.roadmapView.promote.errors.label_missing }] });
      expect(forge.issues).toEqual([]);
    });
  });
});
