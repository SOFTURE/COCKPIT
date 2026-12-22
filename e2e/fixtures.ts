// The e2e's fictional owner and its stack. Nothing here is a real person or a secret.
export const E2E_DATABASE_URL = process.env.E2E_DATABASE_URL ?? "pglite://.data/e2e";
/**
 * Each worker of the `chromium` project runs its own server (e2e/test.ts) on this port plus its worker index, on a
 * database of its own.
 */
export const E2E_WORKER_PORT_BASE = Number(process.env.E2E_WORKER_PORT_BASE ?? 3110);
export function getWorkerDatabaseUrl(index: number): string {
  return `pglite://.data/e2e-worker-${String(index)}`;
}
/** A second server of the same build with APP_LOCALE=pl, on its own port and database (e2e/polish.spec.ts). */
export const E2E_POLISH_PORT = Number(process.env.E2E_POLISH_PORT ?? 3102);
export const E2E_POLISH_DATABASE_URL = "pglite://.data/e2e-pl";
/** A third server whose forge lists the token's repositories slowly (e2e/slow-repository-list.spec.ts), on its own database. */
export const E2E_SLOW_LIST_PORT = Number(process.env.E2E_SLOW_LIST_PORT ?? 3103);
export const E2E_SLOW_LIST_DATABASE_URL = "pglite://.data/e2e-slow-list";
/**
 * A fourth server whose scan queue only e2e/header-refresh.spec.ts fills: the header's Refresh ends when no scan is
 * live, which never holds on the shared database while the other specs keep queuing scans.
 */
export const E2E_REFRESH_PORT = Number(process.env.E2E_REFRESH_PORT ?? 3104);
export const E2E_REFRESH_DATABASE_URL = "pglite://.data/e2e-refresh";
/** The fake forge's path prefix that serves the same forge with a slow repository listing, and that delay. */
export const SLOW_LIST_PATH = "/slow-list";
export const SLOW_LIST_DELAY_MS = 6_000;
/** Under SLOW_LIST_PATH a repository's workflow list comes this late (e2e/slow-workflow-list.spec.ts), inside the forge client's 10 s timeout. */
export const SLOW_WORKFLOWS_DELAY_MS = 9_000;
export const OWNER_EMAIL = "owner@example.com";
export const OWNER_PASSWORD = "e2e owner password 2026";
/** A fictional teammate the owner invited earlier (FR-16): no admin role. */
export const TEAMMATE_EMAIL = "teammate@example.com";
export const TEAMMATE_PASSWORD = "e2e teammate password 2026";
/** The fake forge (e2e/fake-forge.ts) and the fictional token it accepts. */
export const FAKE_FORGE_PORT = Number(process.env.FAKE_FORGE_PORT ?? 3101);
/** The fake forge's origin: its API, and its web pages (the runs, pull requests and issues it links), as GitHub's are. */
export const FAKE_FORGE_ORIGIN = `http://127.0.0.1:${String(FAKE_FORGE_PORT)}`;
/**
 * The same fake server on a second origin for the services that are not the forge (Grafana, the npm registry), as in
 * production: a link to Grafana must not look like a link to the forge (BD-3 tells them apart by origin).
 */
export const FAKE_SERVICES_PORT = Number(process.env.FAKE_SERVICES_PORT ?? 3105);
export const E2E_FORGE_TOKEN = "e2e-forge-token";
/** A second fictional token, of another resource owner, passed as FORGE_EXTRA_TOKENS (CT-6). */
export const E2E_EXTRA_FORGE_TOKEN = "e2e-extra-forge-token";
/** The fake observability backend (Grafana's rules API, served by the fake forge under /grafana) and its token. */
export const E2E_GRAFANA_PATH = "/grafana";
export const E2E_GRAFANA_TOKEN = "e2e-grafana-token";
/** The fake Loki data source the scan counts log errors in (GH-4). */
export const E2E_LOGS_DATASOURCE_UID = "e2e-logs";
/** The fake npm registry (dist-tags only), served by the fake forge under /npm (CT-1). */
export const E2E_NPM_PATH = "/npm";
/** The fake routines API (CT-10), served by the fake forge under /anthropic: COCKPIT never calls api.anthropic.com. */
export const E2E_ROUTINES_PATH = "/anthropic";
/** The fictional routine token the fake routines API accepts. */
export const E2E_ROUTINE_TOKEN = "e2e-fictional-routine-token-7f3a";
/** Seals routine tokens in the e2e; fictional, at least 32 characters. */
export const E2E_ROUTINE_TOKEN_SECRET = "e2e-fictional-routine-token-secret-0001";
/** A trigger id the fake routines API refuses once with a 503, then accepts (the Retry e2e). */
export const E2E_FLAKY_TRIGGER = "trig_e2e_flaky";
/**
 * The project groups e2e (CT-30): repositories of two fictional forge owners, which join the groups that take new
 * projects from their owner (the spec types the second owner with capitals). Only e2e/project-groups.spec.ts watches them.
 */
export const GROUP_OWNER_REPOSITORIES = {
  atlas: ["atlas-works/atlas-app", "atlas-works/atlas-docs"],
  birch: ["birch-labs/birch-app"],
} as const;
/**
 * The grouped projects e2e (CT-32): repositories of two fictional forge owners, each joining the group that takes new
 * projects from it, and one project of no group. Only e2e/grouped-projects.spec.ts watches them.
 */
export const GROUPED_LIST_REPOSITORIES = {
  elm: ["elm-works/elm-app", "elm-works/elm-docs"],
  fir: ["fir-labs/fir-app"],
  loose: ["example-org/loose-app"],
} as const;
/**
 * The other grouped project lists e2e (CT-35): Scan status, Packages and Deploys in the owner's groups. oak-app and
 * stray-app have a deploy workflow and packages; oak-docs and hazel-app have packages only, so Hazel gets no section
 * on Deploys. Only e2e/grouped-other-lists.spec.ts watches them.
 */
export const GROUPED_OTHER_REPOSITORIES = {
  oak: ["oak-works/oak-app", "oak-works/oak-docs"],
  hazel: ["hazel-labs/hazel-app"],
  stray: ["example-org/stray-app"],
} as const;
/**
 * The Packages tabs e2e (BD-4): one project of each fictional owner, each joining the group that takes new projects
 * from it: Birch's is behind npm, Cedar's is current. Only e2e/packages-tabs.spec.ts watches them.
 */
export const PACKAGES_TABS_REPOSITORIES = {
  behind: "birch-crate/birch-behind-app",
  current: "cedar-crate/cedar-current-app",
} as const;
/**
 * The grouped sidebar e2e (CT-33): repositories of two fictional forge owners, each joining the group that takes new
 * projects from it, and one project of no group. Only e2e/grouped-sidebar.spec.ts watches them.
 */
export const GROUPED_SIDEBAR_REPOSITORIES = {
  maple: ["maple-row/maple-app", "maple-row/maple-docs"],
  pine: ["pine-yard/pine-app"],
  loose: ["example-org/sidebar-loose-app"],
} as const;
/**
 * The grouped Broadcast picker e2e (CT-34): repositories of two fictional forge owners, each joining the group that
 * takes new projects from it, and one project of no group. Only e2e/grouped-broadcast-picker.spec.ts watches them.
 */
export const GROUPED_PICKER_REPOSITORIES = {
  rowan: ["rowan-lane/rowan-app", "rowan-lane/rowan-docs"],
  willow: ["willow-hall/willow-app"],
  loose: ["example-org/picker-loose-app"],
} as const;

/**
 * The To release e2e (RF-3): a project due for a release, a freshly released one, one deployed on merge and one never
 * released. Only e2e/to-release.spec.ts and e2e/release-upgrade.spec.ts watch them, each on a server and database of
 * its own.
 */
export const TO_RELEASE_REPOSITORIES = {
  due: "example-org/tide-due-app",
  fresh: "example-org/tide-fresh-app",
  auto: "example-org/tide-auto-app",
  never: "example-org/tide-new-app",
} as const;

/** When the previous version last read the projects e2e/seed-previous-version.ts stores: long before any scan of a run. */
export const PREVIOUS_VERSION_READ_AT = new Date("2026-01-15T12:00:00.000Z");

/** The Scheduled tasks e2e (CT-37): two fictional projects only it watches, and its tasks, seeded by e2e/prepare.ts. */
export const SCHEDULED_REPOSITORIES = ["example-org/almanac-app", "example-org/almanac-web"] as const;

export interface ScheduledTaskFixture {
  readonly id: string;
  readonly title: string;
  readonly prompt: string;
  /** Days after the database is prepared, so the time is always ahead. */
  readonly daysAhead: number;
}

/** Soonest first: the first is run now, the second deleted, the third stays. */
/**
 * A broadcast an assistant ordered over MCP (CT-40), stored ahead of the start since no MCP tool sends one before
 * CT-41. It went to no project, so it changes no project's issues.
 */
export const MCP_BROADCAST = {
  id: "00000000-0000-4000-8000-00000000b0b1",
  title: "Herald MCP check-in",
  body: "Report where the roadmap stands.",
  client: "Example Assistant",
} as const;

export const SCHEDULED_TASKS: readonly ScheduledTaskFixture[] = [
  { id: "00000000-0000-4000-8000-00000000a1a1", title: "Almanac doctor sweep", prompt: "Run the context doctor and fix what it names.\nReport back.", daysAhead: 2 },
  { id: "00000000-0000-4000-8000-00000000a1a2", title: "Almanac dependency review", prompt: "Review the dependency updates of the week.", daysAhead: 4 },
  { id: "00000000-0000-4000-8000-00000000a1a3", title: "Almanac release notes", prompt: "Draft the release notes of the last sprint.", daysAhead: 6 },
];

/**
 * The Board e2e (PL-1): one fictional forge owner whose projects join a group of their own, so the spec filters the
 * shared board by it. plank-app covers every derived column, plank-web a whole-roadmap promotion, plank-lost a project
 * whose state does not read. Only e2e/plan.spec.ts watches them.
 */
export const PLAN_REPOSITORIES = ["plank-works/plank-app", "plank-works/plank-web", "plank-works/plank-lost"] as const;

/**
 * The Board's picks e2e (PL-2): another fictional owner with two projects whose queued roadmaps fill Backlog, in a
 * group of their own, so moving cards to Next never touches what e2e/plan.spec.ts counts. Only e2e/plan-picks.spec.ts
 * watches them.
 */
export const PICK_REPOSITORIES = ["crate-works/crate-app", "crate-works/crate-web"] as const;

/**
 * The Board's send e2e (PL-3): a third fictional owner, in a group of its own: two projects with the cockpit label
 * whose picks become issues, and one without it whose pick fails. Only e2e/plan-send.spec.ts watches them.
 */
export const SEND_REPOSITORIES = ["ship-works/ship-app", "ship-works/ship-web", "ship-works/ship-bare"] as const;
