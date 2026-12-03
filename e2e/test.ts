// The `test` every spec imports (eslint keeps them on it). On top of @softure-ai/testing's test (a client address of
// its own per test) it removes two race classes for every spec at once:
// - Isolation: a worker of a project with `isolatedServer` runs its own app server on its own database
//   (e2e/app-server.ts). A worker runs its tests one after another, so no other test scans, refreshes the page or
//   changes the lists a test reads while it runs.
// - Settled actions: a navigation (`goto`, `reload`, `goBack`, `goForward`) first waits until every server action the
//   context sent has answered, so a navigation never cancels an action a click started (log out, delete, Scan now).
import type { BrowserContext, Page, Request } from "@playwright/test";
import { test as base } from "@softure-ai/testing/playwright";
import { startAppServer } from "./app-server.ts";
import { E2E_WORKER_PORT_BASE, getWorkerDatabaseUrl } from "./fixtures.ts";

export { expect } from "@softure-ai/testing/playwright";

interface IsolationOptions {
  /** The worker runs its own app server on its own database, and `baseURL` points to it. */
  readonly isolatedServer: boolean;
}

interface IsolationFixtures {
  /** The worker's own app server origin, or `undefined` when the project uses a shared server. */
  readonly workerOrigin: string | undefined;
}

/** A server action's request: a POST that names the action in its `next-action` header. */
function isServerActionRequest(request: Request): boolean {
  return request.method() === "POST" && request.headers()["next-action"] !== undefined;
}

const NAVIGATIONS = ["goto", "reload", "goBack", "goForward"] as const;

/** Tracks the context's server actions and makes each page's navigations wait until they have answered. */
function settleActionsBeforeNavigation(context: BrowserContext): void {
  const pending = new Map<Request, Promise<void>>();
  const settled = new Map<Request, () => void>();
  context.on("request", (request) => {
    if (!isServerActionRequest(request)) return;
    pending.set(request, new Promise<void>((resolve) => settled.set(request, resolve)));
  });
  const finish = (request: Request) => {
    settled.get(request)?.();
    settled.delete(request);
    pending.delete(request);
  };
  context.on("requestfinished", finish);
  context.on("requestfailed", finish);
  const waitForActions = async () => {
    while (pending.size > 0) await Promise.all(pending.values());
  };
  const guard = (page: Page) => {
    for (const name of NAVIGATIONS) {
      const navigate = page[name].bind(page) as (...args: unknown[]) => Promise<unknown>;
      Object.assign(page, {
        [name]: async (...args: unknown[]) => {
          await waitForActions();
          return navigate(...args);
        },
      });
    }
  };
  context.pages().forEach(guard);
  context.on("page", guard);
}

export const test = base.extend<object, IsolationOptions & IsolationFixtures>({
  isolatedServer: [false, { scope: "worker", option: true }],
  workerOrigin: [
    async ({ isolatedServer }, use, workerInfo) => {
      if (!isolatedServer) {
        await use(undefined);
        return;
      }
      const index = workerInfo.parallelIndex;
      const server = await startAppServer({ port: E2E_WORKER_PORT_BASE + index, databaseUrl: getWorkerDatabaseUrl(index), label: `app ${String(index)}` });
      try {
        await use(server.origin);
      } finally {
        await server.stop();
      }
    },
    // Building the database and starting the server is setup, not a test: four workers start theirs at once.
    { scope: "worker", timeout: 180_000 },
  ],
  baseURL: async ({ baseURL, workerOrigin }, use) => {
    await use(workerOrigin ?? baseURL);
  },
  context: async ({ context }, use) => {
    settleActionsBeforeNavigation(context);
    await use(context);
  },
});
