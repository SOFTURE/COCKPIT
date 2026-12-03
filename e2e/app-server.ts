// One app server of the built app on a database of its own: e2e/prepare.ts builds the database, then `next start`
// serves it. Each Playwright worker of the `chromium` project runs one (e2e/test.ts), so no other test scans, refreshes
// or changes the lists a test reads.
import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { getServerEnv } from "./server-env.ts";

/** How long the server may take to answer its health check after `next start`. */
const STARTUP_MS = 120_000;
const HEALTH_POLL_MS = 250;

export interface AppServer {
  readonly origin: string;
  readonly stop: () => Promise<void>;
}

export interface AppServerOptions {
  readonly port: number;
  readonly databaseUrl: string;
  /** Prefix of the server's log lines in the test output. */
  readonly label: string;
}

function forwardOutput(child: ChildProcess, label: string): void {
  for (const stream of [child.stdout, child.stderr]) {
    if (stream === null) continue;
    createInterface({ input: stream }).on("line", (line) => {
      process.stdout.write(`[${label}] ${line}\n`);
    });
  }
}

async function runPrepare(env: Record<string, string>, label: string): Promise<void> {
  const prepare = spawn("npx", ["tsx", "e2e/prepare.ts"], { env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] });
  forwardOutput(prepare, label);
  const [code] = (await once(prepare, "exit")) as [number | null];
  if (code !== 0) {
    throw new Error(`startAppServer: e2e/prepare.ts for ${String(env.DATABASE_URL)} exited with ${String(code)}`);
  }
}

async function isHealthy(origin: string): Promise<boolean> {
  try {
    const answer = await fetch(`${origin}/api/health`);
    return answer.ok;
  } catch {
    // Not listening yet: the next poll asks again.
    return false;
  }
}

async function waitUntilHealthy(origin: string, server: ChildProcess): Promise<void> {
  const deadline = Date.now() + STARTUP_MS;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) {
      throw new Error(`startAppServer: the server for ${origin} exited with ${String(server.exitCode)} before it answered`);
    }
    if (await isHealthy(origin)) return;
    await new Promise((resolve) => setTimeout(resolve, HEALTH_POLL_MS));
  }
  throw new Error(`startAppServer: ${origin}/api/health did not answer within ${String(STARTUP_MS)} ms`);
}

/** Stops the server's whole process group (npm, next) and waits until it has exited, so its port is free again. */
async function stopServer(server: ChildProcess): Promise<void> {
  if (server.exitCode !== null || server.pid === undefined) return;
  const exited = once(server, "exit");
  process.kill(-server.pid, "SIGTERM");
  await exited;
}

export async function startAppServer({ port, databaseUrl, label }: AppServerOptions): Promise<AppServer> {
  const origin = `http://localhost:${String(port)}`;
  const env = getServerEnv(origin, databaseUrl);
  await runPrepare(env, label);
  const server = spawn("npx", ["next", "start", "--port", String(port)], {
    env: { ...process.env, ...env },
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });
  forwardOutput(server, label);
  try {
    await waitUntilHealthy(origin, server);
  } catch (error) {
    await stopServer(server);
    throw error;
  }
  return { origin, stop: () => stopServer(server) };
}
