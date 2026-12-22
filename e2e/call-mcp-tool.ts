import type { APIRequestContext } from "@playwright/test";
import { expect } from "./test.ts";

const OPEN_MARKER = "<<<cockpit:untrusted-data>>>";
const CLOSE_MARKER = "<<<cockpit:end-untrusted-data>>>";

let callId = 0;

/** Calls one tool over HTTP as an assistant does and returns the parsed answer between the markers. */
export async function callTool(request: APIRequestContext, token: string, name: string, args: Record<string, unknown> = {}): Promise<unknown> {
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
