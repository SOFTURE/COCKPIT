// Runs the real `cockpit` binary against a running app, through an edge that adds the client address as Cloudflare does.
import { execFile } from "node:child_process";
import { createServer, request as forwardRequest, type Server } from "node:http";
import { clientAddressHeaders } from "@softure-ai/testing/playwright";
import { MCP_PATH } from "../cli/call-tool.ts";

/** The app's time zone (softure.config.ts default), so the CLI formats times as the screens do. */
const APP_TIMEZONE = "Europe/Warsaw";

export interface CliRun {
  readonly code: number;
  readonly stdout: string;
  readonly stderr: string;
}

/** The checkout's bin by default; the packed package's bundled bin when `bin` names it (CMP-18). */
export function runCockpit(args: readonly string[], env: Readonly<Record<string, string>>, bin = "cli/bin.ts"): Promise<CliRun> {
  return new Promise((resolve) => {
    execFile(process.execPath, [bin, ...args], { env: { NODE_ENV: "production", PATH: process.env.PATH ?? "", TZ: APP_TIMEZONE, ...env } }, (error, stdout, stderr) => {
      resolve({ code: typeof error?.code === "number" ? error.code : error === null ? 0 : 1, stdout, stderr });
    });
  });
}

/**
 * The edge in front of the app: it adds the client address the app's rate limits require (Cloudflare does in
 * production), and forwards the CLI's POST to the MCP endpoint unchanged otherwise. Every other request is refused,
 * so the edge reaches one fixed URL and nothing a request names.
 */
export function startEdge(mcpUrl: string): Promise<Server> {
  const edge = createServer((request, response) => {
    if (request.method !== "POST" || request.url !== MCP_PATH) {
      response.writeHead(404).end();
      return;
    }
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      const headers = new Headers();
      for (const [name, value] of Object.entries(request.headers)) {
        if (typeof value === "string" && name !== "host" && name !== "connection") headers.set(name, value);
      }
      for (const [name, value] of Object.entries(clientAddressHeaders())) headers.set(name, value);
      // A fresh connection per request (`agent: false`): a pooled keep-alive socket the app has just closed would
      // turn a good request into a 502 now and then.
      const forward = forwardRequest(mcpUrl, { method: "POST", headers: Object.fromEntries(headers), agent: false }, (answer) => {
        response.writeHead(answer.statusCode ?? 502, answer.headers);
        answer.pipe(response);
      });
      forward.on("error", (error) => {
        console.error(`e2e edge: forwarding to ${mcpUrl} failed: ${error.message}`);
        response.writeHead(502).end();
      });
      forward.end(Buffer.concat(chunks));
    });
  });
  return new Promise((resolve) => edge.listen(0, "127.0.0.1", () => resolve(edge)));
}
