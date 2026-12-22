// NFR-2: a scan of 30 projects stays under 20% of the forge's hourly request limit at the default interval. Counts the
// forge requests of one project's whole scan with every adapter, for the three kinds at their costliest: a deployed
// app with an alert rules file, such an app released from a workflow file of its own, and a library with neither. All have bumped packages waiting for a release, which
// makes the scan read the lockfile at the release too, and a token that cannot read check runs.
import { fakeFetch, type FakeFetchRoute } from "@softure-ai/testing";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { insertRepository } from "../../modules/projects/queries.ts";
import { findAdapterReads } from "../../modules/adapters/reads.ts";
import { createDeployAdapter } from "../../src/adapters/deploy/deploy-adapter.ts";
import { getReleaseFreshness } from "../../src/adapters/deploy/deploy-view.ts";
import { createGrafanaAdapters } from "../../src/adapters/log-errors/logs-adapter.ts";
import { createPackagesAdapter } from "../../src/adapters/packages/packages-adapter.ts";
import { createForgeClient } from "../../src/forge/client.ts";
import { DEFAULT_SCAN_INTERVAL_MINUTES } from "../../src/scan/scan-interval.ts";
import { scanProjects } from "../../src/scan/scan-projects.ts";
import { deployRun, platformDeployment, platformStatus } from "../support/deploy-fixture.ts";
import { createRulesFile } from "../support/grafana-fixture.ts";
import { scanRoutes, TEST_FORGE_API } from "../support/fake-forge-routes.ts";
import { createStateFixture } from "../support/state-fixture.ts";
import { createTestContext, TEST_START, type TestContext } from "../support/test-context.ts";

const KEY = "example-org/kappa-app";
const BASE = `${TEST_FORGE_API}/repos/${KEY}`;

const FORGE_HOURLY_LIMIT = 5000;
const BUDGET_SHARE = 0.2;
const SCANS_PER_HOUR = 60 / DEFAULT_SCAN_INTERVAL_MINUTES;
/** The 30 projects of NFR-2. */
const FLEET = { apps: 19, ownWorkflowApps: 1, libraries: 10 } as const;

const file = (path: string, ref: string) => `${BASE}/contents/${path}?ref=${ref}`;
const lockfile = (version: string) => ({ packages: { "node_modules/@softure-ai/ui": { version } } });
const compose = { type: "file", encoding: "base64", content: Buffer.from("services: {}\n", "utf8").toString("base64") };
const get = (url: string, json: unknown): FakeFetchRoute => ({ method: "GET", url, json });

const CI_RUN = {
  id: 5,
  name: "ci",
  path: ".github/workflows/ci.yml",
  event: "push",
  status: "completed",
  conclusion: "success",
  head_sha: "c1",
  html_url: "https://forge.example.test/run/5",
  created_at: "2026-11-20T09:00:00Z",
};

/** What only a deployed app answers; the same reads of a library are 404. */
const APP_ROUTES: readonly FakeFetchRoute[] = [
  get(`${BASE}/actions/workflows/deploy.yml/runs?per_page=20`, {
    workflow_runs: [deployRun({ id: 1, event: "release", headBranch: "v1.0.0", createdAt: "2026-11-20T08:00:00Z", htmlUrl: "https://forge.example.test/run/1" })],
  }),
  get(`${BASE}/releases?per_page=20`, [{ tag_name: "v1.0.0", body: null }]),
  get(file("docker/prod/docker-compose.yml", "main"), compose),
  get(file("ops/grafana/rules.json", "main"), createRulesFile("kappa-alerts", [{ uid: "kappa-silent", title: "Kappa app silent" }])),
];

/** The same app deployed by another workflow than `deploy.yml`: its deployments stand in for the runs. */
const OWN_WORKFLOW_ROUTES: readonly FakeFetchRoute[] = [
  get(`${BASE}/deployments?per_page=100`, [platformDeployment({ id: 1, sha: "a1a1a1a1", environment: "production", creator: "github-actions[bot]", ref: "v1.0.0", createdAt: "2026-11-20T08:00:00Z" })]),
  get(`${BASE}/deployments/1/statuses?per_page=1`, [platformStatus({ state: "success", createdAt: "2026-11-20T08:05:00Z", logUrl: "https://forge.example.test/actions/runs/1/job/1" })]),
  ...APP_ROUTES.slice(1),
];

const COMMON_ROUTES: readonly FakeFetchRoute[] = [
  ...scanRoutes(KEY, {
    state: { json: createStateFixture({ project: "kappa-app" }) },
    issues: { json: [] },
    release: { json: { tag_name: "v1.0.0", published_at: "2026-11-20T07:55:00Z" } },
    runs: { json: { workflow_runs: [CI_RUN] } },
    doctor: { status: 403, json: { message: "Resource not accessible by personal access token" } },
  }),
  get(`${BASE}/actions/runs/5/jobs?filter=latest&per_page=100`, { jobs: [{ id: 6, name: "context-doctor", status: "completed", conclusion: "success", html_url: "https://forge.example.test/job/6" }] }),
  get(`${BASE}/compare/v1.0.0...main`, {
    ahead_by: 1,
    behind_by: 0,
    commits: [{ sha: "a", commit: { message: "chore(deps): bump SOFTURE packages (2026-11-21) (#1)" }, parents: [{ sha: "base" }] }],
    files: [{ filename: "package-lock.json", status: "modified" }],
  }),
  get(file("package.json", "main"), { dependencies: { "@softure-ai/ui": "^0.4.0" } }),
  get(file("package-lock.json", "main"), lockfile("0.4.0")),
  get(file("package-lock.json", "v1.0.0"), lockfile("0.3.0")),
  get(`${BASE}/pulls?state=all&sort=created&direction=desc&per_page=50`, []),
  { method: "GET", url: /.*/, status: 404, json: { message: "Not Found" }, repeat: true },
];

describe("the forge requests of one project's scan", () => {
  let context: TestContext;

  beforeEach(async () => {
    context = await createTestContext();
    await insertRepository(context.db, { key: KEY, fullName: KEY, defaultBranch: "main", hasState: true, missingPermissions: [], checkedAt: TEST_START });
  });

  afterEach(async () => {
    await context.database.close();
  });

  /** Scans the project once with every adapter and answers the forge URLs it asked for. */
  async function scanOnce(kindRoutes: readonly FakeFetchRoute[]): Promise<string[]> {
    const forge = fakeFetch([...kindRoutes, ...COMMON_ROUTES]);
    const registry = fakeFetch([{ method: "GET", url: /.*/, json: { latest: "0.4.0" }, repeat: true }]);
    const grafana = fakeFetch([{ method: "GET", url: /.*/, json: [], repeat: true }]);
    const client = createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch });
    const adapters = [
      ...createGrafanaAdapters({ GRAFANA_URL: "https://grafana.example.test", GRAFANA_TOKEN: "t" }, grafana.fetch),
      createDeployAdapter(),
      createPackagesAdapter({ NPM_REGISTRY_URL: "https://registry.example.test" }, registry.fetch),
    ];
    expect(await scanProjects({ db: context.db, client, clock: context.clock, adapters })).toMatchObject({ ok: true, value: { kind: "done", summary: { read: 1 } } });
    const reads = await findAdapterReads(context.db);
    expect(getReleaseFreshness(reads.ok ? reads.value : [], KEY)).toMatchObject({
      release: { kind: "published", unreleased: { pullRequests: { count: 0 }, packages: [{ name: "@softure-ai/ui", released: "0.3.0", current: "0.4.0" }] } },
    });
    return forge.calls.map((call) => call.url);
  }

  it("keep 30 projects under 20% of the hourly limit, and no answer is asked for twice", async () => {
    const app = await scanOnce(APP_ROUTES);
    const ownWorkflowApp = await scanOnce(OWN_WORKFLOW_ROUTES);
    const library = await scanOnce([]);
    expect([new Set(app).size, new Set(ownWorkflowApp).size, new Set(library).size]).toEqual([app.length, ownWorkflowApp.length, library.length]);
    // One more request per project is 60 an hour: a change of these numbers is a decision, not a detail.
    expect({ app: app.length, ownWorkflowApp: ownWorkflowApp.length, library: library.length }).toEqual({ app: 16, ownWorkflowApp: 18, library: 17 });
    const hourly = (FLEET.apps * app.length + FLEET.ownWorkflowApps * ownWorkflowApp.length + FLEET.libraries * library.length) * SCANS_PER_HOUR;
    expect(hourly).toBeLessThanOrEqual(FORGE_HOURLY_LIMIT * BUDGET_SHARE);
  });
});
