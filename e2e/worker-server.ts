// Each Playwright worker of the `chromium` project runs its own server of the built app on a database of its own
// (@softure-ai/testing `isolatedServer`), so no other test scans, refreshes or changes the lists a test reads.
// e2e/prepare.ts builds the worker's database before `next start` serves it.
import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import type { IsolatedServerOptions, IsolatedServerWorker } from "@softure-ai/testing/playwright";
import { E2E_WORKER_PORT_BASE, getWorkerDatabaseUrl } from "./fixtures.ts";
import { getServerEnv } from "./server-env.ts";

/** The worker server's health check: it answers once the app is up. */
export const WORKER_HEALTH_PATH = "/api/health";

function forwardOutput(child: ChildProcess, label: string): void {
  for (const stream of [child.stdout, child.stderr]) {
    if (stream === null) continue;
    createInterface({ input: stream }).on("line", (line) => {
      process.stdout.write(`[${label}] ${line}\n`);
    });
  }
}

/** The environment of a worker's server: the shared settings, its own origin and its own database. */
export function getWorkerServerEnv(worker: IsolatedServerWorker): Record<string, string> {
  return getServerEnv(worker.baseURL, getWorkerDatabaseUrl(worker.parallelIndex));
}

/** Builds the worker's database from nothing (e2e/prepare.ts) and returns the environment its server runs with. */
async function prepareWorkerServer(worker: IsolatedServerWorker): Promise<Record<string, string>> {
  const env = getWorkerServerEnv(worker);
  const prepare = spawn("npx", ["tsx", "e2e/prepare.ts"], { env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] });
  forwardOutput(prepare, `app ${String(worker.parallelIndex)}`);
  const [code] = (await once(prepare, "exit")) as [number | null];
  if (code !== 0) {
    throw new Error(`prepareWorkerServer: e2e/prepare.ts for ${env.DATABASE_URL ?? "the worker database"} exited with ${String(code)}`);
  }
  return env;
}

/** The `isolatedServer` option of the `chromium` project: `next start` per worker, on `E2E_WORKER_PORT_BASE + index`. */
export const WORKER_SERVER: IsolatedServerOptions = {
  portBase: E2E_WORKER_PORT_BASE,
  start: ["npx", "next", "start"],
  healthPath: WORKER_HEALTH_PATH,
  prepare: prepareWorkerServer,
};
