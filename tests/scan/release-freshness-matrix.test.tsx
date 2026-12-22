// RF-4: each case of the release rule from the forge's answers to what the owner sees. A real scan with the deploy
// adapter stores the reads of a scripted forge; the row, the "To release" tab, the MCP answer and the terminal are then
// built from that database. The clock stands still, so the 7-day boundary is exact.
import { getAuthOptions } from "@softure-ai/auth/server";
import { createTestAccount } from "@softure-ai/auth/testing";
import { createMcpEndpoint, issueAccessToken } from "@softure-ai/mcp-access/server";
import { fakeFetch, type FakeFetchRoute } from "@softure-ai/testing";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { callTool } from "../../cli/call-tool.ts";
import { runCli } from "../../cli/run-cli.ts";
import { getMessages } from "../../messages/index.ts";
import { findAdapterReads } from "../../modules/adapters/reads.ts";
import { findForgeFacts } from "../../modules/overview/facts.ts";
import { findRepositories } from "../../modules/projects/queries.ts";
import { findReads } from "../../modules/projects/reads.ts";
import config from "../../softure.config.ts";
import { createDeployAdapter } from "../../src/adapters/deploy/deploy-adapter.ts";
import { createForgeClient } from "../../src/forge/client.ts";
import { buildInbox } from "../../src/inbox/build-inbox.ts";
import { createCockpitServerFactory } from "../../src/mcp/cockpit-server.ts";
import { MCP_TOOL_NAMES } from "../../src/mcp/tool-catalog.ts";
import { buildOverview, type Overview } from "../../src/overview/build-overview.ts";
import { OverviewRow } from "../../src/overview/overview-row.tsx";
import { buildOverviewTabs } from "../../src/overview/overview-tabs.ts";
import { scanProjects } from "../../src/scan/scan-projects.ts";
import { FIXTURE_READER } from "../mcp/cockpit-fixture.ts";
import { platformDeployment, platformStatus } from "../support/deploy-fixture.ts";
import { NO_DOCTOR, NO_MERGES, NO_RELEASE, NO_RUNS, scanRoutes, TEST_FORGE_API, type ScanAnswer } from "../support/fake-forge-routes.ts";
import { createStateFixture } from "../support/state-fixture.ts";
import { createTestContext, type TestContext } from "../support/test-context.ts";
import { watchRepositories } from "../support/watch-repositories.ts";

const KEY = "example-org/kappa-app";
const BASE = `${TEST_FORGE_API}/repos/${KEY}`;
const COCKPIT_URL = "http://cockpit.example.test";
const NOW = new Date("2026-11-10T12:00:00.000Z");
const SECOND_MS = 1000;
const DAY_MS = 24 * 60 * 60 * SECOND_MS;
const EN = getMessages("en");
const NOT_FOUND: ScanAnswer = { status: 404, json: { message: "Not Found" } };
const UI_BUMP = { name: "@softure-ai/ui", released: "0.3.0", current: "0.4.0" };
const BUMP_TITLE = "chore(deps): bump SOFTURE packages (2026-11-08) (#7)";

/** What the forge says about the project's release and the commits since it. */
interface ForgeCase {
  /** How long before now v1.0.0 was published; null for a project never released. */
  readonly releasedMsAgo: number | null;
  /** The main branch's commits since the release, oldest first. */
  readonly commits?: readonly string[];
  /** Whether those commits bump `@softure-ai/ui`. */
  readonly isUiBumped?: boolean;
  /** The forge refuses the comparison with the release. */
  readonly isCompareRefused?: boolean;
  /** A hosting platform deploys every merge. */
  readonly isPlatformDeployed?: boolean;
  /** A workflow file other than `deploy.yml` deploys each release. */
  readonly isReleasedByOwnWorkflow?: boolean;
  /** `RELEASE_DUE_DAYS`; the default when left out. */
  readonly releaseDueDays?: number;
}

interface Expected {
  /** The line under the project's name; null for none. */
  readonly note: string | null;
  readonly badge: "due" | "released" | "auto-deploy" | "none";
  readonly mcp: Readonly<Record<string, unknown>>;
  /** The terminal's Release cell. */
  readonly terminal: string;
}

const unreleased = (prs: number, daysSinceRelease: number, packages: readonly unknown[] = []) => ({ prs, isLowerBound: false, items: 0, isItemsLowerBound: false, packages, daysSinceRelease });
const NOT_DUE = { autoDeploy: false, releaseDue: false, releaseDueReasons: [] };
const DUE = { autoDeploy: false, releaseDue: true, releaseDueReasons: [] };

const CASES: readonly (readonly [string, ForgeCase, Expected])[] = [
  [
    "one second under 7 days",
    { releasedMsAgo: 7 * DAY_MS - SECOND_MS, commits: ["Add search (#1)"] },
    { note: "1 change waits for a release for 6 days", badge: "released", mcp: { ...NOT_DUE, unreleased: unreleased(1, 6) }, terminal: "Release v1.0.0 (2026-11-03) · 1 change waits for a release for 6 days" },
  ],
  [
    "exactly 7 days",
    { releasedMsAgo: 7 * DAY_MS, commits: ["Add search (#1)"] },
    { note: "1 change waits for a release for 7 days", badge: "due", mcp: { ...DUE, unreleased: unreleased(1, 7) }, terminal: "Release v1.0.0 (2026-11-03) · 1 change waits for a release for 7 days · To release" },
  ],
  ["zero changes", { releasedMsAgo: 30 * DAY_MS }, { note: null, badge: "released", mcp: { ...NOT_DUE, unreleased: unreleased(0, 30) }, terminal: "Release v1.0.0 (2026-10-11)" }],
  [
    "a project deployed on every merge",
    { releasedMsAgo: 30 * DAY_MS, commits: ["fix(security): escape labels (#1)"], isPlatformDeployed: true },
    { note: null, badge: "auto-deploy", mcp: { ...NOT_DUE, autoDeploy: true, unreleased: unreleased(1, 30) }, terminal: "Release v1.0.0 (2026-10-11)" },
  ],
  [
    "a project released from its own workflow file",
    { releasedMsAgo: 7 * DAY_MS, commits: ["Add search (#1)"], isReleasedByOwnWorkflow: true },
    { note: "1 change waits for a release for 7 days", badge: "due", mcp: { ...DUE, release: { lastDeployAt: "2026-11-03T12:10:00.000Z" }, unreleased: unreleased(1, 7) }, terminal: "Release v1.0.0 (2026-11-03) · 1 change waits for a release for 7 days · To release" },
  ],
  [
    "automation commits only",
    { releasedMsAgo: 30 * DAY_MS, commits: ["docs(roadmap): sync after merge", "docs(roadmap): close the roadmap (#2)", "Fix a typo without a pull request"] },
    { note: null, badge: "released", mcp: { ...NOT_DUE, unreleased: unreleased(0, 30) }, terminal: "Release v1.0.0 (2026-10-11)" },
  ],
  [
    "package bumps only",
    { releasedMsAgo: 8 * DAY_MS, commits: [BUMP_TITLE], isUiBumped: true },
    {
      note: "1 change waits for a release for 8 days",
      badge: "due",
      mcp: { ...DUE, releaseDueReasons: ["softure_packages"], unreleased: unreleased(0, 8, [UI_BUMP]) },
      terminal: "Release v1.0.0 (2026-11-02) · 1 change waits for a release for 8 days · To release",
    },
  ],
  [
    "a security fix among the changes",
    { releasedMsAgo: 8 * DAY_MS, commits: ["Add search (#1)", "fix(security): escape labels (#3)"] },
    {
      note: "2 changes wait for a release for 8 days",
      badge: "due",
      mcp: { ...DUE, releaseDueReasons: ["security_fixes"], unreleased: unreleased(2, 8) },
      terminal: "Release v1.0.0 (2026-11-02) · 2 changes wait for a release for 8 days · To release",
    },
  ],
  [
    "a security fix two days after the release",
    { releasedMsAgo: 2 * DAY_MS, commits: ["fix(security): escape labels (#3)"] },
    { note: "1 change waits for a release for 2 days", badge: "released", mcp: { ...NOT_DUE, unreleased: unreleased(1, 2) }, terminal: "Release v1.0.0 (2026-11-08) · 1 change waits for a release for 2 days" },
  ],
  ["no release", { releasedMsAgo: null }, { note: null, badge: "none", mcp: { ...NOT_DUE, release: null, unreleased: null }, terminal: "No release" }],
  [
    "a comparison the forge refuses",
    { releasedMsAgo: 30 * DAY_MS, isCompareRefused: true, isUiBumped: true },
    {
      note: null,
      badge: "released",
      mcp: { ...NOT_DUE, unreleased: { prs: null, isLowerBound: false, items: null, isItemsLowerBound: false, packages: [UI_BUMP], daysSinceRelease: 30 } },
      terminal: "Release v1.0.0 (2026-10-11)",
    },
  ],
  [
    "one second under a threshold of 14 days",
    { releasedMsAgo: 14 * DAY_MS - SECOND_MS, commits: ["Add search (#1)"], releaseDueDays: 14 },
    { note: "1 change waits for a release for 13 days", badge: "released", mcp: { ...NOT_DUE, unreleased: unreleased(1, 13) }, terminal: "Release v1.0.0 (2026-10-27) · 1 change waits for a release for 13 days" },
  ],
  [
    "exactly a threshold of 14 days",
    { releasedMsAgo: 14 * DAY_MS, commits: ["Add search (#1)"], releaseDueDays: 14 },
    { note: "1 change waits for a release for 14 days", badge: "due", mcp: { ...DUE, unreleased: unreleased(1, 14) }, terminal: "Release v1.0.0 (2026-10-27) · 1 change waits for a release for 14 days · To release" },
  ],
];

const get = (path: string, answer: ScanAnswer): FakeFetchRoute => ({ method: "GET", url: `${BASE}${path}`, ...answer });
const lockfile = (version: string): ScanAnswer => ({ json: { lockfileVersion: 3, packages: { "node_modules/@softure-ai/ui": { version } } } });

function getCompareAnswer({ commits = [], isUiBumped = false, isCompareRefused = false }: ForgeCase): ScanAnswer {
  if (isCompareRefused) {
    return { status: 403, json: { message: "Resource not accessible by personal access token" } };
  }
  return {
    json: {
      ahead_by: commits.length,
      behind_by: 0,
      commits: commits.map((message, index) => ({ sha: `c${String(index)}`, commit: { message }, parents: [{ sha: `c${String(index - 1)}` }] })),
      files: isUiBumped ? [{ filename: "package-lock.json", status: "modified" }] : [],
    },
  };
}

/** The deployments GitHub Actions writes: the release's, and a newer one of a job that only reads production secrets. */
function getOwnWorkflowRoutes(publishedAt: string): FakeFetchRoute[] {
  const deployedAt = new Date(Date.parse(publishedAt) + 10 * 60 * SECOND_MS).toISOString();
  const creator = "github-actions[bot]";
  return [
    get("/deployments?per_page=100", {
      json: [
        platformDeployment({ id: 12, sha: "b2b2b2b2b2", environment: "production", creator, createdAt: NOW.toISOString() }),
        platformDeployment({ id: 11, sha: "a1a1a1a1a1", environment: "production", creator, ref: "v1.0.0", createdAt: deployedAt }),
      ],
    }),
    get("/deployments/11/statuses?per_page=1", { json: [platformStatus({ state: "success", createdAt: deployedAt, logUrl: "https://forge.example.test/actions/runs/501/job/7" })] }),
    get("/releases?per_page=20", { json: [{ tag_name: "v1.0.0", body: null }] }),
  ];
}

/** Everything the scan asks the forge about the project; any other read answers 404, as for a file it does not have. */
function getForgeRoutes(forge: ForgeCase): FakeFetchRoute[] {
  const publishedAt = forge.releasedMsAgo === null ? null : new Date(NOW.getTime() - forge.releasedMsAgo).toISOString();
  const deployedAt = new Date(NOW.getTime() - DAY_MS).toISOString();
  return [
    ...scanRoutes(KEY, {
      state: { json: createStateFixture({ project: "kappa-app", owner_queue: [] }) },
      issues: { json: [] },
      release: publishedAt === null ? NO_RELEASE : { json: { tag_name: "v1.0.0", published_at: publishedAt } },
      runs: NO_RUNS,
      doctor: NO_DOCTOR,
      merges: NO_MERGES,
    }),
    ...(forge.isPlatformDeployed === true
      ? [
          get("/deployments?per_page=100", { json: [platformDeployment({ id: 9, sha: "a1a1a1a1a1", createdAt: deployedAt })] }),
          get("/deployments/9/statuses?per_page=1", { json: [platformStatus({ state: "success", createdAt: deployedAt, logUrl: "https://platform.example.test/9" })] }),
        ]
      : []),
    ...(forge.isReleasedByOwnWorkflow === true ? getOwnWorkflowRoutes(publishedAt ?? NOW.toISOString()) : []),
    get("/compare/v1.0.0...main", getCompareAnswer(forge)),
    get("/contents/package-lock.json?ref=v1.0.0", lockfile(UI_BUMP.released)),
    get("/contents/package-lock.json?ref=main", lockfile(forge.isUiBumped === true ? UI_BUMP.current : UI_BUMP.released)),
    { method: "GET", url: /.*/, ...NOT_FOUND, repeat: true },
  ];
}

/** The overview from the stored reads, as the app's loader builds it. */
async function readOverview({ db }: TestContext, releaseDueDays: number | undefined): Promise<Overview> {
  const [repositories, reads, facts, adapterReads] = await Promise.all([findRepositories(db), findReads(db), findForgeFacts(db), findAdapterReads(db)]);
  if (!repositories.ok || !reads.ok || !facts.ok || !adapterReads.ok) throw new Error("readOverview: a stored read failed");
  return buildOverview({
    projects: repositories.value,
    reads: reads.value,
    facts: facts.value,
    adapterReads: adapterReads.value,
    unansweredByKey: new Map(),
    now: NOW,
    ...(releaseDueDays === undefined ? {} : { releaseDueDays }),
  });
}

const refuseWrite = (): never => {
  throw new Error("release-freshness-matrix: nothing here writes");
};

describe("what waits for a release, from the forge to every surface", () => {
  let context: TestContext;

  beforeEach(async () => {
    context = await createTestContext(NOW);
    await watchRepositories(context.db, [KEY]);
  });

  afterEach(async () => {
    await context.database.close();
  });

  async function scan(forge: ForgeCase): Promise<void> {
    const client = createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: fakeFetch(getForgeRoutes(forge)).fetch });
    const outcome = await scanProjects({ db: context.db, client, clock: context.clock, adapters: [createDeployAdapter()] });
    expect(outcome).toMatchObject({ ok: true, value: { kind: "done", summary: { read: 1, failed: 0 } } });
  }

  /** The app's MCP endpoint over this overview, and a read token for it. */
  async function serve(overview: Overview): Promise<{ readonly token: string; readonly fetch: typeof fetch }> {
    const reader = { ...FIXTURE_READER, readInbox: () => Promise.resolve(buildInbox([], NOW, "UTC")), readOverview: () => Promise.resolve(overview) };
    const endpoint = createMcpEndpoint({ createServer: createCockpitServerFactory({ reader, answer: refuseWrite, send: refuseWrite, retry: refuseWrite, promote: refuseWrite }) });
    const account = await createTestAccount(context.database.db, {
      email: "owner@example.com",
      createdAt: new Date(NOW.getTime() - 60_000),
      password: "correct horse battery staple",
      scrypt: getAuthOptions(config).password.scrypt,
    });
    const issued = await issueAccessToken(context, { userId: account.id, name: "Terminal", canWrite: false });
    if (!issued.ok) throw new Error(issued.error);
    const route: typeof fetch = (input, init) => {
      const request = new Request(input, init);
      request.headers.set("cf-connecting-ip", "198.18.0.9");
      return endpoint(context, request);
    };
    return { token: issued.value.token, fetch: route };
  }

  it.each(CASES)("%s", async (_label, forge, expected) => {
    await scan(forge);
    const overview = await readOverview(context, forge.releaseDueDays);
    const [row] = overview.rows;
    if (row === undefined) throw new Error("the overview has no row");

    // The screen: the note, the badge and the tab.
    const markup = renderToStaticMarkup(
      <OverviewRow
        row={row}
        copy={EN.overview}
        healthCopy={EN.health}
        wakeCopy={EN.wake}
        driftCopy={EN.drift}
        compactCopy={EN.compactBadges}
        deployCopy={EN.deploy}
        locale="en"
        formatTime={(date) => date.toISOString()}
      />,
    );
    expect(/data-unreleased=""[^>]*>([^<]*)</.exec(markup)?.[1] ?? null).toBe(expected.note);
    expect([...new Set([...markup.matchAll(/data-release="([^"]*)"/g)].map((match) => match[1]))]).toEqual([expected.badge]);
    const isDue = expected.badge === "due";
    expect(buildOverviewTabs(overview.rows, "release").rows.map(({ key }) => key)).toEqual(isDue ? [KEY] : []);

    // The assistant: the tool's own answer, before the terminal's schema narrows it.
    const { token, fetch } = await serve(overview);
    const answer = await callTool({ url: new URL(COCKPIT_URL), token, name: MCP_TOOL_NAMES.project, args: { project: KEY }, fetch });
    expect(answer).toMatchObject({ ok: true, value: { project: { project: KEY, ...expected.mcp } } });

    // The terminal.
    const lines: string[] = [];
    const io = { env: { COCKPIT_URL, COCKPIT_TOKEN: token }, fetch, stdout: (text: string) => lines.push(text), stderr: (text: string) => lines.push(text) };
    expect(await runCli(["project", KEY], io)).toBe(0);
    expect(/^Release +(.*?) *$/m.exec(lines.join("\n"))?.[1]).toBe(expected.terminal);
  });
});
