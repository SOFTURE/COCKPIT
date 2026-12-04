import { defineConfig, devices } from "@playwright/test";
import { softurePlaywrightUse, type IsolatedServerWorkerFixtures } from "@softure-ai/testing/playwright";
import {
  E2E_POLISH_DATABASE_URL,
  E2E_POLISH_PORT,
  E2E_REFRESH_DATABASE_URL,
  E2E_REFRESH_PORT,
  E2E_SLOW_LIST_DATABASE_URL,
  E2E_SLOW_LIST_PORT,
  FAKE_FORGE_PORT,
  SLOW_LIST_PATH,
} from "./e2e/fixtures.ts";
import { FORGE_ORIGIN, getServerEnv } from "./e2e/server-env.ts";
import { WORKER_SERVER } from "./e2e/worker-server.ts";

// Black-box tests of the built app (`npm run build` first). Every worker of the `chromium` project starts its own server
// on a fresh, migrated PGlite directory with the owner account (e2e/worker-server.ts, e2e/prepare.ts); the other projects share
// one server each, started here.
const POLISH_ORIGIN = `http://localhost:${String(E2E_POLISH_PORT)}`;
const SLOW_LIST_ORIGIN = `http://localhost:${String(E2E_SLOW_LIST_PORT)}`;
const REFRESH_ORIGIN = `http://localhost:${String(E2E_REFRESH_PORT)}`;
const POLISH_SPEC = /polish\.spec\.ts$/;
const SLOW_REPOSITORY_LIST_SPEC = /slow-repository-list\.spec\.ts$/;
const SLOW_WORKFLOW_LIST_SPEC = /slow-workflow-list\.spec\.ts$/;
const REFRESH_SPEC = /header-refresh\.spec\.ts$/;

export default defineConfig<object, Pick<IsolatedServerWorkerFixtures, "isolatedServer">>({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // No retries: a test that passes on the second try is a flaky test, not a green one.
  retries: 0,
  reporter: process.env.CI ? [["github"], ["list"]] : [["list"]],
  use: {
    ...softurePlaywrightUse(),
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], isolatedServer: WORKER_SERVER }, testIgnore: [POLISH_SPEC, SLOW_REPOSITORY_LIST_SPEC, SLOW_WORKFLOW_LIST_SPEC, REFRESH_SPEC] },
    // The same build with APP_LOCALE=pl: no English copy may show (CV-3).
    { name: "polish", use: { ...devices["Desktop Chrome"], baseURL: POLISH_ORIGIN }, testMatch: POLISH_SPEC },
    // The same build whose forge lists the token's repositories and the workflows slowly: Settings before the list arrives
    // (#55), Actions and the sidebar before the workflows arrive. The server keeps the token's list once read, so the
    // workflow spec (which adds its repository on Settings, reading that list) starts only after the spec that needs
    // the list unread has finished.
    { name: "slow-list", use: { ...devices["Desktop Chrome"], baseURL: SLOW_LIST_ORIGIN }, testMatch: SLOW_REPOSITORY_LIST_SPEC },
    { name: "slow-workflows", use: { ...devices["Desktop Chrome"], baseURL: SLOW_LIST_ORIGIN }, testMatch: SLOW_WORKFLOW_LIST_SPEC, dependencies: ["slow-list"] },
    // The same build on a database whose scans only the header's Refresh queues: it waits for the queue to go idle.
    { name: "refresh", use: { ...devices["Desktop Chrome"], baseURL: REFRESH_ORIGIN }, testMatch: REFRESH_SPEC },
  ],
  webServer: [
    {
      command: `npx tsx e2e/fake-forge.ts`,
      url: `${FORGE_ORIGIN}/health`,
      reuseExistingServer: false,
      timeout: 30_000,
      env: { FAKE_FORGE_PORT: String(FAKE_FORGE_PORT) },
    },
    {
      command: `npx tsx e2e/prepare.ts && npm run start -- --port ${String(E2E_POLISH_PORT)}`,
      url: `${POLISH_ORIGIN}/api/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: { ...getServerEnv(POLISH_ORIGIN, E2E_POLISH_DATABASE_URL), APP_LOCALE: "pl" },
    },
    {
      command: `npx tsx e2e/prepare.ts && npm run start -- --port ${String(E2E_SLOW_LIST_PORT)}`,
      url: `${SLOW_LIST_ORIGIN}/api/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: { ...getServerEnv(SLOW_LIST_ORIGIN, E2E_SLOW_LIST_DATABASE_URL), FORGE_API_URL: `${FORGE_ORIGIN}${SLOW_LIST_PATH}` },
    },
    {
      command: `npx tsx e2e/prepare.ts && npm run start -- --port ${String(E2E_REFRESH_PORT)}`,
      url: `${REFRESH_ORIGIN}/api/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: getServerEnv(REFRESH_ORIGIN, E2E_REFRESH_DATABASE_URL),
    },
  ],
});
