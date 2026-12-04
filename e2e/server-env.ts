// The environment every e2e app server shares: the fake forge and its fake services, the fictional tokens, jobs in the
// app process and no regular scan (the tests' Scan now scans). Each server adds its origin and database.
import {
  E2E_EXTRA_FORGE_TOKEN,
  E2E_FORGE_TOKEN,
  E2E_GRAFANA_PATH,
  E2E_GRAFANA_TOKEN,
  E2E_LOGS_DATASOURCE_UID,
  E2E_NPM_PATH,
  E2E_ROUTINE_TOKEN_SECRET,
  E2E_ROUTINES_PATH,
  FAKE_FORGE_PORT,
  FAKE_SERVICES_PORT,
} from "./fixtures.ts";

export const FORGE_ORIGIN = `http://127.0.0.1:${String(FAKE_FORGE_PORT)}`;
/** Grafana and the npm registry: the fake forge's second origin, never the forge's own. */
const SERVICES_ORIGIN = `http://127.0.0.1:${String(FAKE_SERVICES_PORT)}`;

export const SERVER_ENV: Readonly<Record<string, string>> = {
  FORGE_API_URL: FORGE_ORIGIN,
  FORGE_TOKEN: E2E_FORGE_TOKEN,
  FORGE_EXTRA_TOKENS: E2E_EXTRA_FORGE_TOKEN,
  GRAFANA_URL: `${SERVICES_ORIGIN}${E2E_GRAFANA_PATH}`,
  GRAFANA_TOKEN: E2E_GRAFANA_TOKEN,
  GRAFANA_LOGS_DATASOURCE_UID: E2E_LOGS_DATASOURCE_UID,
  JOBS_IN_APP_PROCESS: "true",
  NPM_REGISTRY_URL: `${SERVICES_ORIGIN}${E2E_NPM_PATH}`,
  // CT-10: routines fire against the fake routines API, never api.anthropic.com.
  ROUTINES_API_URL: `${FORGE_ORIGIN}${E2E_ROUTINES_PATH}`,
  ROUTINE_TOKEN_SECRET: E2E_ROUTINE_TOKEN_SECRET,
  // A regular scan would read the projects in the middle of a test that did not ask for it.
  SCAN_INTERVAL_MINUTES: "off",
};

/** The environment of one app server: the shared settings plus its own origin and database. */
export function getServerEnv(origin: string, databaseUrl: string): Record<string, string> {
  return { ...SERVER_ENV, APP_ORIGIN: origin, DATABASE_URL: databaseUrl, E2E_DATABASE_URL: databaseUrl };
}
