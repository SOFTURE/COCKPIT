// COCKPIT's MCP server: read tools over the overview, the inbox, one project, the roadmaps, the board (PL-4) and the
// broadcasts (FR-13), and for a write token or grant the write tools: answering an entry through the inbox's rule
// (FR-14), sending a broadcast through the panel's rule (CT-41), retrying one project's failed send through the
// panel's Retry (CT-43) and promoting a roadmap through the roadmap page's rule (CT-45). Text from the watched
// repositories reaches the assistant between untrusted-data markers.
import type { McpServer } from "@modelcontextprotocol/server";
import {
  createMcpServerFactory,
  createUntrustedWrapper,
  withToolErrors,
  type McpBuildInfo,
  type VersionedMcpServerFactory,
} from "@softure-ai/mcp-access/server";
import { createLogger } from "@softure-ai/observability";
import { z } from "zod";
import { en } from "../../messages/en.ts";
import type { AppMessages } from "../../messages/index.ts";
import { createAnswerEntryInput, getAnswerErrorHints, toAnsweredValue, toEntryAnswerRequest, type EntryAnswerer } from "./answer-tool.ts";
import { BROADCAST_LIST_DEFAULT_LIMIT, BROADCAST_LIST_MAX_LIMIT, findBroadcastAnswer, findSendAnswer, toBroadcastListAnswer } from "./broadcast-reads.ts";
import {
  createRetryBroadcastSendInput,
  createSendBroadcastInput,
  getBroadcastErrorHints,
  toBroadcastRequest,
  toBroadcastSentValue,
  toRetryRequest,
  type BroadcastRetrier,
  type BroadcastSender,
} from "./broadcast-tool.ts";
import { toInboxAnswer, toOverviewAnswer, toProjectDetailAnswer } from "./answers.ts";
import type { CockpitReader } from "./cockpit-reader.ts";
import { createPromoteRoadmapInput, getPromoteErrorHints, toPromotedAnswer, type RoadmapPromoter } from "./roadmap-promote-tool.ts";
import { resolvePlanBoardFilter, toPlanBoardAnswer } from "./plan-reads.ts";
import { findProjectRow, toRoadmapAnswer, toRoadmapListAnswer } from "./roadmap-reads.ts";
import { MCP_SERVER_NAME, MCP_TOOL_NAMES } from "./tool-catalog.ts";

export interface CockpitServerOptions {
  readonly reader: CockpitReader;
  /** The inbox's rule with the database, the forge and the clock wired; called only for a token that can write. */
  readonly answer: EntryAnswerer;
  /** The roadmap page's promotion (`promoteAndWake`) with the forge, the loader and the routines wired; write tokens only. */
  readonly promote: RoadmapPromoter;
  /** The panel's broadcast rule with the database, the forge, the clock and the wake wired; only for a write identity. */
  readonly send: BroadcastSender;
  /** The panel's retry rule with the database, the forge, the clock and the wake wired; only for a write identity (CT-43). */
  readonly retry: BroadcastRetrier;
  /** Adds `get_server_info` with the served tool contract; production passes the build info of ops. */
  readonly buildInfo?: () => McpBuildInfo | Promise<McpBuildInfo>;
  /** The app's copy in its locale; English by default. */
  readonly messages?: AppMessages;
  /** The app's origin, for the in-app links the roadmap and broadcast tools answer; production passes `config.appOrigin`. */
  readonly appOrigin?: string;
}

/** The origin of a local run, as `softure.config.ts` falls back to without APP_ORIGIN. */
export const DEFAULT_APP_ORIGIN = "http://localhost:3000";

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const;
// A repeat returns the first answer (idempotent); it writes to the forge (open world).
const ANSWER_HINTS = { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true } as const;
/** Sent again without its optional `requestId`, a broadcast is a new one. */
const BROADCAST_HINTS = { ...ANSWER_HINTS, idempotentHint: false } as const;

// The markers are a protocol, the same in every language (the Polish dictionary keeps them byte for byte).
export const untrustedText = createUntrustedWrapper({ open: en.mcp.untrustedOpen, close: en.mcp.untrustedClose });

type McpCopy = AppMessages["mcp"];

function getProjectHints(copy: McpCopy) {
  return { "mcp.project_invalid": copy.errors.projectInvalid, "mcp.project_unknown": copy.errors.projectUnknown };
}

const logger = createLogger("mcp");

type ToolErrorOptions = Parameters<typeof withToolErrors>[1];

function getErrorCode(value: unknown): string | null {
  if (typeof value === "object" && value !== null && "ok" in value && value.ok === false && "error" in value) {
    return typeof value.error === "string" ? value.error : "unknown";
  }
  return null;
}

/**
 * Runs one tool call through `withToolErrors` and logs it: the tool, the account, the outcome (the refusal's code) and
 * how long it took; never the arguments or the answer.
 */
export async function runLoggedTool(tool: string, userId: string, work: () => unknown, options?: ToolErrorOptions) {
  const startedAt = performance.now();
  let code: string | null = null;
  const result = await withToolErrors(async () => {
    const value: unknown = await work();
    code = getErrorCode(value);
    return value;
  }, options);
  const fields = { tool, user_id: userId, duration_ms: Math.round(performance.now() - startedAt) };
  if (result.isError !== true) {
    logger.info("mcp tool called", fields);
  } else if (code === null) {
    logger.error("mcp tool failed", fields);
  } else {
    logger.info("mcp tool refused", { ...fields, code });
  }
  return result;
}

/** The value as indented JSON between the untrusted-data markers. */
export function wrapAnswer(value: unknown): string {
  return untrustedText.wrap(JSON.stringify(value, null, 2));
}

function registerReadTools(server: McpServer, options: { reader: CockpitReader; userId: string; copy: McpCopy }): void {
  const { reader, userId, copy } = options;
  server.registerTool(
    MCP_TOOL_NAMES.overview,
    { title: copy.tools.getOverview.title, description: copy.tools.getOverview.description, annotations: READ_ONLY },
    () =>
      runLoggedTool(
        MCP_TOOL_NAMES.overview,
        userId,
        async () => {
          const [overview, ciUsage] = await Promise.all([reader.readInbox().then(reader.readOverview), reader.readCiUsage()]);
          return wrapAnswer(toOverviewAnswer(overview, ciUsage));
        },
        { label: MCP_TOOL_NAMES.overview },
      ),
  );
  server.registerTool(
    MCP_TOOL_NAMES.inbox,
    { title: copy.tools.getInbox.title, description: copy.tools.getInbox.description, annotations: READ_ONLY },
    () =>
      runLoggedTool(MCP_TOOL_NAMES.inbox, userId, async () => wrapAnswer(toInboxAnswer(await reader.readInbox())), {
        label: MCP_TOOL_NAMES.inbox,
      }),
  );
  server.registerTool(
    MCP_TOOL_NAMES.project,
    {
      title: copy.tools.getProject.title,
      description: copy.tools.getProject.description,
      inputSchema: z.object({ project: z.string().min(1).max(200).describe(copy.tools.getProject.projectInput) }),
      annotations: READ_ONLY,
    },
    ({ project }) =>
      runLoggedTool(
        MCP_TOOL_NAMES.project,
        userId,
        async () => {
          const inbox = await reader.readInbox();
          const detail = toProjectDetailAnswer(await reader.readOverview(inbox), inbox, project);
          return detail.ok ? { ok: true as const, value: wrapAnswer(detail.value) } : detail;
        },
        { label: MCP_TOOL_NAMES.project, hints: getProjectHints(copy) },
      ),
  );
}

function registerBroadcastReadTools(server: McpServer, options: { reader: CockpitReader; userId: string; messages: AppMessages }): void {
  const { reader, userId, messages } = options;
  const { listBroadcasts, getBroadcast } = messages.mcp.tools;
  server.registerTool(
    MCP_TOOL_NAMES.listBroadcasts,
    {
      title: listBroadcasts.title,
      description: listBroadcasts.description,
      inputSchema: z.object({
        limit: z.number().int().min(1).max(BROADCAST_LIST_MAX_LIMIT).optional().describe(listBroadcasts.limitInput),
      }),
      annotations: READ_ONLY,
    },
    ({ limit }) =>
      runLoggedTool(
        MCP_TOOL_NAMES.listBroadcasts,
        userId,
        async () => wrapAnswer(toBroadcastListAnswer(await reader.readBroadcasts(), limit ?? BROADCAST_LIST_DEFAULT_LIMIT)),
        { label: MCP_TOOL_NAMES.listBroadcasts },
      ),
  );
  server.registerTool(
    MCP_TOOL_NAMES.getBroadcast,
    {
      title: getBroadcast.title,
      description: getBroadcast.description,
      inputSchema: z.object({ id: z.string().trim().min(1).max(100).describe(getBroadcast.idInput) }),
      annotations: READ_ONLY,
    },
    ({ id }) =>
      runLoggedTool(
        MCP_TOOL_NAMES.getBroadcast,
        userId,
        async () => {
          const answer = findBroadcastAnswer(await reader.readBroadcast(id), messages.broadcast);
          return answer.ok ? { ok: true as const, value: wrapAnswer(answer.value) } : answer;
        },
        { label: MCP_TOOL_NAMES.getBroadcast, hints: { "mcp.broadcast_unknown": messages.mcp.errors.broadcastUnknown } },
      ),
  );
}

function registerRoadmapTools(server: McpServer, options: { reader: CockpitReader; userId: string; copy: McpCopy; appOrigin: string }): void {
  const { reader, userId, copy, appOrigin } = options;
  const listCopy = copy.tools.listRoadmaps;
  const getCopy = copy.tools.getRoadmap;
  const hints = { ...getProjectHints(copy), "mcp.roadmap_unknown": copy.errors.roadmapUnknown };
  server.registerTool(
    MCP_TOOL_NAMES.listRoadmaps,
    {
      title: listCopy.title,
      description: listCopy.description,
      inputSchema: z.object({
        project: z.string().min(1).max(200).optional().describe(listCopy.projectInput),
        includeDone: z.boolean().optional().describe(listCopy.includeDoneInput),
      }),
      annotations: READ_ONLY,
    },
    ({ project, includeDone }) =>
      runLoggedTool(
        MCP_TOOL_NAMES.listRoadmaps,
        userId,
        async () => {
          // The stored scan only: no forge call, however many projects are watched.
          const inbox = await reader.readInbox();
          const [overview, states] = await Promise.all([reader.readOverview(inbox), reader.readProjectStates()]);
          const list = toRoadmapListAnswer({ overview, states, appOrigin, project, includeDone: includeDone ?? false });
          return list.ok ? { ok: true as const, value: wrapAnswer(list.value) } : list;
        },
        { label: MCP_TOOL_NAMES.listRoadmaps, hints },
      ),
  );
  server.registerTool(
    MCP_TOOL_NAMES.getRoadmap,
    {
      title: getCopy.title,
      description: getCopy.description,
      inputSchema: z.object({
        project: z.string().min(1).max(200).describe(getCopy.projectInput),
        slug: z.string().min(1).max(200).describe(getCopy.slugInput),
      }),
      annotations: READ_ONLY,
    },
    ({ project, slug }) =>
      runLoggedTool(
        MCP_TOOL_NAMES.getRoadmap,
        userId,
        async () => {
          const row = findProjectRow(await reader.readOverview(await reader.readInbox()), project);
          if (!row.ok) {
            return row;
          }
          const loaded = await reader.readRoadmap(row.value.key, slug.trim());
          return loaded === null
            ? { ok: false as const, error: "mcp.roadmap_unknown" }
            : { ok: true as const, value: wrapAnswer(toRoadmapAnswer({ project: row.value.fullName, loaded, appOrigin })) };
        },
        { label: MCP_TOOL_NAMES.getRoadmap, hints },
      ),
  );
}

function registerPlanBoardTool(server: McpServer, options: { reader: CockpitReader; userId: string; messages: AppMessages; appOrigin: string }): void {
  const { reader, userId, messages, appOrigin } = options;
  const tool = messages.mcp.tools.getPlanBoard;
  server.registerTool(
    MCP_TOOL_NAMES.planBoard,
    {
      title: tool.title,
      description: tool.description,
      inputSchema: z.object({
        project: z.string().min(1).max(200).optional().describe(tool.projectInput),
        group: z.string().min(1).max(200).optional().describe(tool.groupInput),
      }),
      annotations: READ_ONLY,
    },
    ({ project, group }) =>
      runLoggedTool(
        MCP_TOOL_NAMES.planBoard,
        userId,
        async () => {
          // The board page's own loader: the stored scan and the owner's picks, no forge call.
          const [overview, groups] = await Promise.all([reader.readInbox().then(reader.readOverview), reader.readProjectGroups()]);
          const selection = resolvePlanBoardFilter({ overview, groups, project, group });
          if (!selection.ok) {
            return selection;
          }
          const board = await reader.readPlanBoard(selection.value.filter);
          const answer = toPlanBoardAnswer({ board, overview, appOrigin, columnTitles: messages.plan.columns, selection: selection.value, groups });
          return { ok: true as const, value: wrapAnswer(answer) };
        },
        { label: MCP_TOOL_NAMES.planBoard, hints: { ...getProjectHints(messages.mcp), "mcp.group_unknown": messages.mcp.errors.groupUnknown } },
      ),
  );
}

function registerAnswerTool(server: McpServer, options: { reader: CockpitReader; answer: EntryAnswerer; userId: string; messages: AppMessages }): void {
  const { reader, answer, userId, messages } = options;
  const tool = messages.mcp.tools.answerEntry;
  server.registerTool(
    MCP_TOOL_NAMES.answerEntry,
    { title: tool.title, description: tool.description, inputSchema: createAnswerEntryInput(tool), annotations: ANSWER_HINTS },
    (input) =>
      runLoggedTool(
        MCP_TOOL_NAMES.answerEntry,
        userId,
        async () => {
          const request = toEntryAnswerRequest({ input, inbox: await reader.readInbox(), userId, defuse: untrustedText.defuse });
          if (!request.ok) {
            return request;
          }
          const sent = await answer(request.value);
          return sent.ok ? { ok: true as const, value: toAnsweredValue({ project: input.project.trim(), entryId: input.entry, sent: sent.value, copy: tool }) } : sent;
        },
        { label: MCP_TOOL_NAMES.answerEntry, hints: { ...getProjectHints(messages.mcp), ...getAnswerErrorHints(messages.inbox.errors) } },
      ),
  );
}

function registerSendBroadcastTool(
  server: McpServer,
  options: { send: BroadcastSender; userId: string; clientName: string | null; appOrigin: string; messages: AppMessages },
): void {
  const { send, userId, clientName, appOrigin, messages } = options;
  const tool = messages.mcp.tools.sendBroadcast;
  server.registerTool(
    MCP_TOOL_NAMES.sendBroadcast,
    // The same requestId continues the same broadcast (idempotent); it writes to the forge (open world).
    { title: tool.title, description: tool.description, inputSchema: createSendBroadcastInput(tool), annotations: BROADCAST_HINTS },
    (input) =>
      runLoggedTool(
        MCP_TOOL_NAMES.sendBroadcast,
        userId,
        async () => {
          const request = toBroadcastRequest({ input, userId, clientName });
          if (!request.ok) {
            return request;
          }
          const sent = await send(request.value);
          if (!sent.ok) {
            return sent;
          }
          const value = toBroadcastSentValue({ ...sent.value, repositoryKeys: request.value.repositoryKeys, appOrigin, messages });
          return { ok: true as const, value };
        },
        { label: MCP_TOOL_NAMES.sendBroadcast, hints: { ...getProjectHints(messages.mcp), ...getBroadcastErrorHints(messages.broadcast.errors) } },
      ),
  );
}

function registerRetryBroadcastSendTool(
  server: McpServer,
  options: { reader: CockpitReader; retry: BroadcastRetrier; userId: string; messages: AppMessages },
): void {
  const { reader, retry, userId, messages } = options;
  const tool = messages.mcp.tools.retryBroadcastSend;
  server.registerTool(
    MCP_TOOL_NAMES.retryBroadcastSend,
    // A project that already has its issue is refused, so a repeat never creates a second one; it writes to the forge.
    { title: tool.title, description: tool.description, inputSchema: createRetryBroadcastSendInput(tool), annotations: ANSWER_HINTS },
    (input) =>
      runLoggedTool(
        MCP_TOOL_NAMES.retryBroadcastSend,
        userId,
        async () => {
          const request = toRetryRequest(input);
          if (!request.ok) {
            return request;
          }
          const retried = await retry({ ...request.value, userId });
          if (!retried.ok) {
            return retried;
          }
          // The project's send as get_broadcast shows it, read after the retry through the detail page's loader.
          const answer = findSendAnswer(await reader.readBroadcast(request.value.broadcastId), request.value.repositoryKey, messages.broadcast);
          return answer.ok ? { ok: true as const, value: wrapAnswer(answer.value) } : answer;
        },
        {
          label: MCP_TOOL_NAMES.retryBroadcastSend,
          hints: {
            ...getProjectHints(messages.mcp),
            ...getBroadcastErrorHints(messages.broadcast.errors),
            "mcp.broadcast_unknown": messages.mcp.errors.broadcastUnknown,
          },
        },
      ),
  );
}

function registerPromoteTool(server: McpServer, options: { reader: CockpitReader; promote: RoadmapPromoter; userId: string; messages: AppMessages }): void {
  const { reader, promote, userId, messages } = options;
  const tool = messages.mcp.tools.promoteRoadmap;
  server.registerTool(
    MCP_TOOL_NAMES.promoteRoadmap,
    { title: tool.title, description: tool.description, inputSchema: createPromoteRoadmapInput(tool), annotations: ANSWER_HINTS },
    ({ project, slug, item }) =>
      runLoggedTool(
        MCP_TOOL_NAMES.promoteRoadmap,
        userId,
        async () => {
          const row = findProjectRow(await reader.readOverview(await reader.readInbox()), project);
          if (!row.ok) {
            return row;
          }
          const itemId = item?.trim() ?? null;
          const promoted = await promote({ userId, repository: { key: row.value.key, fullName: row.value.fullName }, slug: slug.trim(), itemId });
          return promoted.ok
            ? { ok: true as const, value: wrapAnswer(toPromotedAnswer({ project: row.value.fullName, itemId, result: promoted.value })) }
            : promoted;
        },
        { label: MCP_TOOL_NAMES.promoteRoadmap, hints: { ...getProjectHints(messages.mcp), ...getPromoteErrorHints(messages) } },
      ),
  );
}

/** The factory the endpoint calls once per request: every token gets the read tools, a write token also the writes. */
export function createCockpitServerFactory(options: CockpitServerOptions): VersionedMcpServerFactory {
  const { reader, answer, send, retry, promote, buildInfo, messages = en, appOrigin = DEFAULT_APP_ORIGIN } = options;
  const copy = messages.mcp;
  return createMcpServerFactory({
    name: MCP_SERVER_NAME,
    title: copy.serverTitle,
    serverOptions: { instructions: copy.instructions },
    strictToolInput: true,
    ...(buildInfo === undefined ? {} : { serverInfoTool: { buildInfo, tools: true } }),
    registerTools: (server, { userId, canWrite, clientName }) => {
      registerReadTools(server, { reader, userId, copy });
      registerBroadcastReadTools(server, { reader, userId, messages });
      registerRoadmapTools(server, { reader, userId, copy, appOrigin });
      registerPlanBoardTool(server, { reader, userId, messages, appOrigin });
      if (canWrite) {
        registerAnswerTool(server, { reader, answer, userId, messages });
        registerSendBroadcastTool(server, { send, userId, clientName: clientName ?? null, appOrigin, messages });
        registerRetryBroadcastSendTool(server, { reader, retry, userId, messages });
        registerPromoteTool(server, { reader, promote, userId, messages });
      }
    },
  });
}
