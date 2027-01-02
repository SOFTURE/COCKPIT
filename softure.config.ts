// COCKPIT's SOFTURE configuration. Every secret and every watched repository comes from the environment or the
// database at run time; nothing here names a real person, project or host.
import { auth, AUTH_RATE_LIMIT_BUCKETS } from "@softure-ai/auth";
import { authJobSchedules } from "@softure-ai/auth/jobs";
import { defineSoftureConfig } from "@softure-ai/core";
import { registerSoftureConfig } from "@softure-ai/core/next";
import { jobs } from "@softure-ai/jobs";
import { MCP_RATE_LIMIT_BUCKETS, mcpAccess } from "@softure-ai/mcp-access";
import { mcpAccessJobSchedules } from "@softure-ai/mcp-access/jobs";
import { ops } from "@softure-ai/ops";
import { security } from "@softure-ai/security";
import { securityJobSchedules } from "@softure-ai/security/jobs";
import { adapters } from "./modules/adapters/index.ts";
import { ciUsage } from "./modules/ci-usage/index.ts";
import { overview } from "./modules/overview/index.ts";
import { projects } from "./modules/projects/index.ts";
import { CI_USAGE_QUEUE } from "./src/ci-usage/ci-usage-queue.ts";
import { getCiUsageSettings } from "./src/ci-usage/ci-usage-settings.ts";
import { isMcpWritingAllowed } from "./src/mcp/mcp-writes.ts";
import { MCP_SERVER_NAME, MCP_TOOL_CATALOG } from "./src/mcp/tool-catalog.ts";
import { getReleaseDueDays } from "./src/overview/release-due-days.ts";
import { getScanSchedule } from "./src/scan/scan-interval.ts";
import { SCAN_QUEUE } from "./src/scan/scan-queue.ts";
import { FIRE_QUEUE } from "./src/routines/fire-queue.ts";
import { SCHEDULED_TASK_QUEUE } from "./src/scheduled/scheduled-task-queue.ts";
import { getClientIpResolver } from "./src/security/client-ip-resolver.ts";
import { getAppLocale } from "./src/locale/app-locale.ts";
import { authPl } from "./messages/packages/auth-pl.ts";
import { mcpAccessPl } from "./messages/packages/mcp-access-pl.ts";

/** Local runs, tests and the e2e use an in-process Postgres (PGlite) in this folder; production sets DATABASE_URL. */
export const LOCAL_DATABASE_URL = "pglite://.data/dev";

/** The page the owner lands on after signing in (FR-1). */
export const LANDING_PATH = "/inbox";

/** Settings → Team: the members, with remove (FR-16). */
export const TEAM_PATH = "/settings/team";

/**
 * A stack without an edge in front of it (`next dev`, the e2e) has no header naming the client. Such a stack counts
 * every request under one shared key; production refuses unidentified clients (security README §3).
 */
const isUnidentifiedClientAllowed = process.env.ALLOW_UNIDENTIFIED_CLIENTS === "true";

/** The language of the screens, MCP and the CLI's server side: `en` (default) or `pl` (APP_LOCALE). */
const APP_LOCALE = getAppLocale(process.env.APP_LOCALE);

/** The app's time zone: the dates in the screens. */
const APP_TIMEZONE = process.env.APP_TIMEZONE ?? "Europe/Warsaw";

/** After how many days without a release a project with unreleased changes is due for one (RF-2). */
export const RELEASE_DUE_DAYS = getReleaseDueDays(process.env.RELEASE_DUE_DAYS);

/** The monthly CI budget and what GitHub's plan includes (FR-18). */
export const CI_USAGE_SETTINGS = getCiUsageSettings(process.env);

const config = defineSoftureConfig({
  database: { url: process.env.DATABASE_URL ?? LOCAL_DATABASE_URL },
  locale: APP_LOCALE,
  timezone: APP_TIMEZONE,
  appOrigin: process.env.APP_ORIGIN ?? "http://localhost:3000",
  modules: [
    security({
      clientIp: getClientIpResolver(process.env),
      unidentified: isUnidentifiedClientAllowed ? { key: "local" } : "refuse",
      buckets: { ...AUTH_RATE_LIMIT_BUCKETS, ...MCP_RATE_LIMIT_BUCKETS },
    }),
    // One owner account, created by the operator (`npm run create-account`) and made admin (`npm run grant-role`);
    // nobody can sign up (FR-1). A teammate's account is created the same way; teammates see and answer the same
    // projects (FR-16). There are no invitations (no `invitations.send`).
    auth({
      registrationClosed: true,
      routes: { afterLogin: LANDING_PATH, afterLogout: "/login" },
      password: { minLength: 12 },
      messages: { pl: authPl },
    }),
    ops(),
    // COCKPIT's own tables: the watched repositories (FR-2) and their latest scan reads (FR-3).
    projects(),
    // What the scan reads from the forge beside the state: release, CI and quality-review runs (FR-7, FR-8).
    overview(),
    // What the optional adapters read beside the scan: health from observability (FR-17).
    adapters(),
    // What CI used and cost this month in every watched project, against a budget (FR-18).
    ciUsage(),
    // Assistants read the overview, the inbox and a project over MCP with a token or OAuth (FR-13); a write token
    // or grant also answers an entry through the inbox's rule (FR-14). MCP_ALLOW_WRITES=0 makes every token read only.
    mcpAccess({
      serverName: MCP_SERVER_NAME,
      tools: [...MCP_TOOL_CATALOG],
      allowWrites: isMcpWritingAllowed(process.env.MCP_ALLOW_WRITES),
      // Only the owner adds connectors: registration stays shut except in a window the operator opens with
      // `open-client-registration --minutes=15 --commit`. Clients registered earlier keep working.
      oauth: { enabled: true, registration: "closed" },
      messages: { pl: mcpAccessPl },
    }),
    // The scan runs once per period however many workers run (FR-3); scripts/worker.ts runs the queues.
    jobs({
      queues: {
        [SCAN_QUEUE]: { maxAttempts: 3, concurrency: 1, leaseSeconds: 600 },
        // The CI usage pass (FR-18), beside the scan so a busy month's first read never holds it up.
        [CI_USAGE_QUEUE]: { maxAttempts: 3, concurrency: 1, leaseSeconds: 600 },
        // Queued routine fires (CT-10): a limit or a 429 waits here; one run a minute fires what is due.
        [FIRE_QUEUE]: { maxAttempts: 3, concurrency: 1, leaseSeconds: 300 },
        // Scheduled tasks (CT-36): one run a minute sends the tasks whose time has come; the claim keeps each to one send.
        [SCHEDULED_TASK_QUEUE]: { maxAttempts: 3, concurrency: 1, leaseSeconds: 300 },
      },
      schedules: {
        ...authJobSchedules,
        ...securityJobSchedules,
        ...mcpAccessJobSchedules,
        [SCAN_QUEUE]: getScanSchedule(process.env.SCAN_INTERVAL_MINUTES),
        [CI_USAGE_QUEUE]: getScanSchedule(process.env.SCAN_INTERVAL_MINUTES),
        [FIRE_QUEUE]: { every: "1m" },
        [SCHEDULED_TASK_QUEUE]: { every: "1m" },
      },
    }),
  ],
});

registerSoftureConfig(config);
export default config;
