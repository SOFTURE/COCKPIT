// COCKPIT's MCP tools as the token page lists them; the server registers the same names (catalog parity test).
import type { McpToolDefinitionInput } from "@softure-ai/mcp-access";
import { en } from "../../messages/en.ts";
import { pl } from "../../messages/pl.ts";

/** The name assistants list the server under. */
export const MCP_SERVER_NAME = "cockpit";

export const MCP_TOOL_NAMES = {
  overview: "get_overview",
  inbox: "get_inbox",
  project: "get_project",
  answerEntry: "answer_entry",
  sendBroadcast: "send_broadcast",
  listBroadcasts: "list_broadcasts",
  getBroadcast: "get_broadcast",
  retryBroadcastSend: "retry_broadcast_send",
  listRoadmaps: "list_roadmaps",
  getRoadmap: "get_roadmap",
  promoteRoadmap: "promote_roadmap",
  planBoard: "get_plan_board",
} as const;


type ToolCopyName = keyof typeof en.mcp.tools;
type ToolText = "title" | "description" | "example";

/** One text of a tool in every language COCKPIT speaks; the token page and the server pick the app's locale. */
function localize(tool: ToolCopyName, text: ToolText): { en: string; pl: string } {
  return { en: en.mcp.tools[tool][text], pl: pl.mcp.tools[tool][text] };
}

/** The read tools for every token; answering an entry (FR-14), sending a broadcast (CT-41), retrying its failed send
 * (CT-43) and promoting a roadmap (CT-45) need write access. */
export const MCP_TOOL_CATALOG: readonly McpToolDefinitionInput[] = [
  {
    name: MCP_TOOL_NAMES.overview,
    access: "read",
    title: localize("getOverview", "title"),
    description: localize("getOverview", "description"),
    example: localize("getOverview", "example"),
  },
  {
    name: MCP_TOOL_NAMES.inbox,
    access: "read",
    title: localize("getInbox", "title"),
    description: localize("getInbox", "description"),
    example: localize("getInbox", "example"),
  },
  {
    name: MCP_TOOL_NAMES.project,
    access: "read",
    title: localize("getProject", "title"),
    description: localize("getProject", "description"),
    example: localize("getProject", "example"),
  },
  {
    name: MCP_TOOL_NAMES.listRoadmaps,
    access: "read",
    title: localize("listRoadmaps", "title"),
    description: localize("listRoadmaps", "description"),
    example: localize("listRoadmaps", "example"),
  },
  {
    name: MCP_TOOL_NAMES.getRoadmap,
    access: "read",
    title: localize("getRoadmap", "title"),
    description: localize("getRoadmap", "description"),
    example: localize("getRoadmap", "example"),
  },
  {
    name: MCP_TOOL_NAMES.planBoard,
    access: "read",
    title: localize("getPlanBoard", "title"),
    description: localize("getPlanBoard", "description"),
    example: localize("getPlanBoard", "example"),
  },
  {
    name: MCP_TOOL_NAMES.answerEntry,
    access: "write",
    title: localize("answerEntry", "title"),
    description: localize("answerEntry", "description"),
    example: localize("answerEntry", "example"),
  },
  {
    name: MCP_TOOL_NAMES.sendBroadcast,
    access: "write",
    title: localize("sendBroadcast", "title"),
    description: localize("sendBroadcast", "description"),
    example: localize("sendBroadcast", "example"),
  },
  {
    name: MCP_TOOL_NAMES.promoteRoadmap,
    access: "write",
    title: localize("promoteRoadmap", "title"),
    description: localize("promoteRoadmap", "description"),
    example: localize("promoteRoadmap", "example"),
  },
  {
    name: MCP_TOOL_NAMES.listBroadcasts,
    access: "read",
    title: localize("listBroadcasts", "title"),
    description: localize("listBroadcasts", "description"),
    example: localize("listBroadcasts", "example"),
  },
  {
    name: MCP_TOOL_NAMES.getBroadcast,
    access: "read",
    title: localize("getBroadcast", "title"),
    description: localize("getBroadcast", "description"),
    example: localize("getBroadcast", "example"),
  },
  {
    name: MCP_TOOL_NAMES.retryBroadcastSend,
    access: "write",
    title: localize("retryBroadcastSend", "title"),
    description: localize("retryBroadcastSend", "description"),
    example: localize("retryBroadcastSend", "example"),
  },
];
