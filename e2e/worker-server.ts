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

async function runDatabaseScript(worker: IsolatedServerWorker, script: string, env: Readonly<Record<string, string>>): Promise<void> {
  const child = spawn("npx", ["tsx", script], { env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] });
  forwardOutput(child, `app ${String(worker.parallelIndex)}`);
  const [code] = (await once(child, "exit")) as [number | null];
  if (code !== 0) {
    throw new Error(`runDatabaseScript: ${script} for ${env.DATABASE_URL ?? "the worker database"} exited with ${String(code)}`);
  }
}

/** Builds the worker's database from nothing (e2e/prepare.ts) and returns the environment its server runs with. */
async function prepareWorkerServer(worker: IsolatedServerWorker): Promise<Record<string, string>> {
  const env = getWorkerServerEnv(worker);
  await runDatabaseScript(worker, "e2e/prepare.ts", env);
  return env;
}

/** The `isolatedServer` option of the `chromium` project: `next start` per worker, on `E2E_WORKER_PORT_BASE + index`. */
export const WORKER_SERVER: IsolatedServerOptions = {
  portBase: E2E_WORKER_PORT_BASE,
  start: ["npx", "next", "start"],
  healthPath: WORKER_HEALTH_PATH,
  prepare: prepareWorkerServer,
};

/**
 * A worker's server on a database the previous version filled (e2e/seed-previous-version.ts), with a release due after
 * one day instead of the default seven. The seed runs before the server starts: PGlite takes one process at a time.
 */
export const UPGRADED_SERVER: IsolatedServerOptions = {
  ...WORKER_SERVER,
  prepare: async (worker) => {
    const env = await prepareWorkerServer(worker);
    await runDatabaseScript(worker, "e2e/seed-previous-version.ts", env);
    return { ...env, RELEASE_DUE_DAYS: "1" };
  },
};
