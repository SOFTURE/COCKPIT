import { fakeFetch, type FakeFetchRoute } from "@softure-ai/testing";
import { describe, expect, it } from "vitest";
import { createDeployAdapter } from "../../src/adapters/deploy/deploy-adapter.ts";
import { getPlatformName } from "../../src/adapters/deploy/read-platform-deploys.ts";
import { createForgeClient } from "../../src/forge/client.ts";
import { TEST_FORGE_API, type ScanAnswer } from "../support/fake-forge-routes.ts";
import { deployRun, platformDeployment, platformStatus } from "../support/deploy-fixture.ts";

const PROJECT = { owner: "example-org", name: "lambda-site", branch: "main" };
const BASE = `${TEST_FORGE_API}/repos/example-org/lambda-site`;
const RUNS_URL = `${BASE}/actions/workflows/deploy.yml/runs?per_page=20`;
const DEPLOYMENTS_URL = `${BASE}/deployments?per_page=100`;
const STATUSES_URL = (id: number) => `${BASE}/deployments/${String(id)}/statuses?per_page=1`;
const LOG_URL = (id: number) => `https://platform.example.test/example-org/lambda-site/${String(id)}`;
const SITE_URL = (id: number) => `https://lambda-site-${String(id)}.platform.example.test`;

const NOT_FOUND: ScanAnswer = { status: 404, json: { message: "Not Found" } };
const NOT_FOUND_ELSEWHERE: FakeFetchRoute = { method: "GET", url: /.*/, status: 404, json: { message: "Not Found" }, repeat: true };

function readWith(deployments: ScanAnswer, statuses: Readonly<Record<number, ScanAnswer>> = {}, runs: ScanAnswer = NOT_FOUND) {
  const routes: FakeFetchRoute[] = [
    { method: "GET", url: RUNS_URL, ...runs },
    { method: "GET", url: DEPLOYMENTS_URL, ...deployments },
    ...Object.entries(statuses).map(([id, answer]): FakeFetchRoute => ({ method: "GET", url: STATUSES_URL(Number(id)), ...answer })),
    NOT_FOUND_ELSEWHERE,
  ];
  const forge = fakeFetch(routes);
  const client = createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch });
  return { forge, read: () => createDeployAdapter().read({ client, project: PROJECT, latestRelease: { status: "ok", value: null } }) };
}

const statusAnswer = (...statuses: ReturnType<typeof platformStatus>[]): ScanAnswer => ({ json: statuses });
const success = (id: number, createdAt: string) => statusAnswer(platformStatus({ state: "success", createdAt, logUrl: LOG_URL(id), environmentUrl: SITE_URL(id) }));

describe("the deploy adapter for a site a hosting platform deploys", () => {
  it("shows the newest successful production deployment as live and last, ignoring previews", async () => {
    const { forge, read } = readWith(
      {
        json: [
          platformDeployment({ id: 33, sha: "c3c3c3c3c3c3", environment: "Preview", createdAt: "2026-11-30T12:00:00Z" }),
          platformDeployment({ id: 32, sha: "b2b2b2b2b2b2", createdAt: "2026-11-30T10:00:00Z" }),
          platformDeployment({ id: 31, sha: "a1a1a1a1a1a1", createdAt: "2026-11-29T10:00:00Z" }),
        ],
      },
      { 32: success(32, "2026-11-30T10:01:00Z") },
    );
    await expect(read()).resolves.toEqual({
      status: "value",
      value: {
        production: { version: "b2b2b2b", at: "2026-11-30T10:01:00Z" },
        last: { result: "passed", version: "b2b2b2b", verify: null, failedStep: null, url: LOG_URL(32), at: "2026-11-30T10:01:00Z" },
        waiting: null,
        platform: { name: "Vercel", siteUrl: SITE_URL(32) },
        freshness: { autoDeploy: true, lastDeploy: { result: "passed", at: "2026-11-30T10:01:00Z" }, release: { kind: "none" } },
      },
    });
    // It stops at the live deployment: the older one's status is never read.
    expect(forge.calls.map((call) => call.url)).toEqual([RUNS_URL, DEPLOYMENTS_URL, STATUSES_URL(32)]);
  });

  it("finds the production deployment behind a whole page of previews", async () => {
    const previews = Array.from({ length: 100 }, (_, index) => platformDeployment({ id: 100 + index, sha: "c3c3c3c3c3c3", environment: "Preview", createdAt: "2026-11-30T12:00:00Z" }));
    const forge = fakeFetch([
      { method: "GET", url: RUNS_URL, ...NOT_FOUND },
      { method: "GET", url: DEPLOYMENTS_URL, json: previews },
      { method: "GET", url: `${DEPLOYMENTS_URL}&environment=Production`, json: [platformDeployment({ id: 32, sha: "b2b2b2b2b2b2", createdAt: "2026-11-20T10:00:00Z" })] },
      { method: "GET", url: STATUSES_URL(32), ...success(32, "2026-11-20T10:01:00Z") },
    ]);
    const client = createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch });

    await expect(createDeployAdapter().read({ client, project: PROJECT, latestRelease: { status: "ok", value: null } })).resolves.toMatchObject({ status: "value", value: { production: { version: "b2b2b2b" } } });
  });

  it("keeps the earlier deployment live when the newest production deployment failed", async () => {
    const { read } = readWith(
      {
        json: [
          platformDeployment({ id: 42, sha: "d4d4d4d4d4d4", environment: "Production – lambda-site", createdAt: "2026-11-30T10:00:00Z" }),
          platformDeployment({ id: 41, sha: "e5e5e5e5e5e5", environment: "production", createdAt: "2026-11-29T10:00:00Z" }),
        ],
      },
      {
        42: statusAnswer(platformStatus({ state: "failure", createdAt: "2026-11-30T10:02:00Z", logUrl: LOG_URL(42) })),
        41: success(41, "2026-11-29T10:01:00Z"),
      },
    );
    await expect(read()).resolves.toEqual({
      status: "value",
      value: {
        production: { version: "e5e5e5e", at: "2026-11-29T10:01:00Z" },
        last: { result: "failed", version: "d4d4d4d", verify: null, failedStep: null, url: LOG_URL(42), at: "2026-11-30T10:02:00Z" },
        waiting: null,
        platform: { name: "Vercel", siteUrl: SITE_URL(41) },
        freshness: { autoDeploy: true, lastDeploy: { result: "failed", at: "2026-11-30T10:02:00Z" }, release: { kind: "none" } },
      },
    });
  });

  it("shows a building deployment as running with no version live yet", async () => {
    const { read } = readWith(
      { json: [platformDeployment({ id: 51, sha: "f6f6f6f6f6f6", creator: "netlify[bot]", createdAt: "2026-11-30T10:00:00Z" })] },
      { 51: statusAnswer(platformStatus({ state: "in_progress", createdAt: "2026-11-30T10:00:30Z", logUrl: LOG_URL(51) })) },
    );
    await expect(read()).resolves.toEqual({
      status: "value",
      value: {
        production: null,
        last: { result: "running", version: "f6f6f6f", verify: null, failedStep: null, url: LOG_URL(51), at: "2026-11-30T10:00:30Z" },
        waiting: null,
        platform: { name: "Netlify", siteUrl: null },
        freshness: { autoDeploy: true, lastDeploy: { result: "running", at: "2026-11-30T10:00:30Z" }, release: { kind: "none" } },
      },
    });
  });

  it("reads at most five statuses when no production deployment succeeded", async () => {
    const deployments = [60, 61, 62, 63, 64, 65].map((id) => platformDeployment({ id, sha: `${String(id)}aaaaaaaaaa`, createdAt: `2026-11-${String(id - 40)}T10:00:00Z` }));
    const failed = (id: number) => statusAnswer(platformStatus({ state: "error", createdAt: `2026-11-${String(id - 40)}T10:01:00Z`, logUrl: LOG_URL(id) }));
    const { forge, read } = readWith({ json: deployments }, { 65: failed(65), 64: failed(64), 63: failed(63), 62: failed(62), 61: failed(61) });
    const answer = await read();
    expect(answer).toMatchObject({ status: "value", value: { production: null, last: { result: "failed", version: "65aaaaa" } } });
    expect(forge.calls).toHaveLength(2 + 5);
  });

  it("prefers the deploy workflow over platform deployments", async () => {
    const run = deployRun({ id: 7, event: "release", headBranch: "v1.0.0", createdAt: "2026-11-20T08:00:00Z", htmlUrl: "https://forge.example.test/example-org/lambda-site/actions/runs/7" });
    const { forge, read } = readWith({ json: [] }, {}, { json: { total_count: 1, workflow_runs: [run] } });
    await expect(read()).resolves.toMatchObject({ status: "value", value: { production: { version: "v1.0.0" } } });
    expect(forge.calls.map((call) => call.url)).not.toContain(DEPLOYMENTS_URL);
  });

  it.each([
    ["has only previews", { json: [platformDeployment({ id: 70, sha: "abcdefabcdef", environment: "Preview", createdAt: "2026-11-30T10:00:00Z" })] }],
    ["has none", { json: [] }],
    ["refuses a token without Deployments read", { status: 403, json: { message: "Resource not accessible by personal access token" } }],
  ] as const)("shows no deploy when the forge %s", async (_label, answer) => {
    const { read } = readWith(answer);
    await expect(read()).resolves.toEqual({
      status: "value",
      value: { production: null, last: null, waiting: null, freshness: { autoDeploy: false, lastDeploy: null, release: { kind: "none" } } },
    });
  });

  it.each([
    ["not a list of deployments", { json: { deployments: "nope" } }, {}, "deployments_invalid"],
    ["unavailable", { status: 502, json: { message: "Bad gateway" } }, {}, "deployments_unreadable"],
    [
      "linking elsewhere than the web",
      { json: [platformDeployment({ id: 80, sha: "0123456789ab", createdAt: "2026-11-30T10:00:00Z" })] },
      { 80: statusAnswer({ ...platformStatus({ state: "success", createdAt: "2026-11-30T10:01:00Z" }), log_url: "javascript:alert(1)" }) },
      "deployments_invalid",
    ],
    [
      "without any link to the deployment",
      { json: [platformDeployment({ id: 81, sha: "0123456789ab", createdAt: "2026-11-30T10:00:00Z" })] },
      { 81: statusAnswer(platformStatus({ state: "success", createdAt: "2026-11-30T10:01:00Z" })) },
      "deployments_invalid",
    ],
  ] as const)("is unknown when the deployments are %s", async (_label, deployments, statuses, reason) => {
    const { read } = readWith(deployments, statuses);
    await expect(read()).resolves.toEqual({ status: "unknown", reason });
  });

  it("passes a forge rate limit on, so the scan stops", async () => {
    const { read } = readWith({ status: 429, json: { message: "slow down" }, headers: { "retry-after": "30" } });
    await expect(read()).resolves.toEqual({ status: "rate_limited", retryAfterSeconds: 30 });
  });
});

describe("the deploy adapter for a project another workflow than deploy.yml deploys", () => {
  const RUN_LINK = (id: number) => `https://forge.example.test/example-org/lambda-site/actions/runs/${String(id)}/job/1`;
  const RELEASES_URL = `${BASE}/releases?per_page=20`;
  const byActions = (id: number, ref: string, createdAt: string) => platformDeployment({ id, sha: `${String(id)}aaaaaaaaaa`, environment: "production", creator: "github-actions[bot]", ref, createdAt });
  const status = (id: number, state: "success" | "failure" | "in_progress", createdAt: string) => statusAnswer(platformStatus({ state, createdAt, logUrl: RUN_LINK(id * 10) }));

  function readActions(deployments: readonly unknown[], statuses: Readonly<Record<number, ScanAnswer>>, releases: ScanAnswer) {
    const fake = fakeFetch([
      { method: "GET", url: RUNS_URL, ...NOT_FOUND },
      { method: "GET", url: DEPLOYMENTS_URL, json: deployments },
      ...Object.entries(statuses).map(([id, answer]): FakeFetchRoute => ({ method: "GET", url: STATUSES_URL(Number(id)), ...answer })),
      { method: "GET", url: RELEASES_URL, ...releases },
      NOT_FOUND_ELSEWHERE,
    ]);
    const client = createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: fake.fetch });
    return createDeployAdapter().read({ client, project: PROJECT, latestRelease: { status: "ok", value: null } });
  }
  const RELEASES: ScanAnswer = { json: [{ tag_name: "v1.1.0", body: null }, { tag_name: "v1.0.0", body: null }] };

  it("names the release tag in production and the failed one after it, without a platform", async () => {
    const answer = await readActions(
      [byActions(12, "v1.1.0", "2026-11-30T10:00:00Z"), byActions(11, "v1.0.0", "2026-11-29T10:00:00Z")],
      { 12: status(12, "failure", "2026-11-30T10:02:00Z"), 11: status(11, "success", "2026-11-29T10:01:00Z") },
      RELEASES,
    );
    expect(answer).toEqual({
      status: "value",
      value: {
        production: { version: "v1.0.0", at: "2026-11-29T10:01:00Z" },
        last: { result: "failed", version: "v1.1.0", verify: null, failedStep: null, url: RUN_LINK(120), at: "2026-11-30T10:02:00Z" },
        waiting: { release: null, merged: null, secrets: null },
        freshness: { autoDeploy: false, lastDeploy: { result: "failed", at: "2026-11-30T10:02:00Z" }, release: { kind: "none" } },
      },
    });
  });

  it("shows a running deploy, and skips one whose status is not written yet", async () => {
    const answer = await readActions(
      [byActions(13, "v1.1.0", "2026-11-30T10:05:00Z"), byActions(12, "v1.1.0", "2026-11-30T10:00:00Z")],
      { 13: { json: [] }, 12: status(12, "in_progress", "2026-11-30T10:01:00Z") },
      RELEASES,
    );
    expect(answer).toMatchObject({ status: "value", value: { production: null, last: { result: "running", version: "v1.1.0", url: RUN_LINK(120) }, freshness: { autoDeploy: false } } });
  });

  it("never takes a job that only reads the production secrets for a deploy of a released project", async () => {
    const answer = await readActions([byActions(12, "main", "2026-11-30T10:00:00Z")], {}, RELEASES);
    expect(answer).toMatchObject({ status: "value", value: { production: null, last: null, freshness: { autoDeploy: false, lastDeploy: null } } });
  });

  it("keeps the last deploy of a project without a release, naming no version", async () => {
    const answer = await readActions([byActions(12, "main", "2026-11-30T10:00:00Z")], { 12: status(12, "success", "2026-11-30T10:01:00Z") }, { json: [] });
    expect(answer).toMatchObject({
      status: "value",
      value: { production: null, last: { result: "passed", version: null }, freshness: { autoDeploy: false, lastDeploy: { result: "passed", at: "2026-11-30T10:01:00Z" } } },
    });
  });

  it.each([
    ["with releases", RELEASES],
    ["without a release", { json: [] }],
  ] as const)("leaves a hosted site %s auto-deployed when a newer job only read its production secrets", async (_label, releases) => {
    const hosted = platformDeployment({ id: 11, sha: "b2b2b2b2b2b2", createdAt: "2026-11-29T10:00:00Z" });
    const answer = await readActions([byActions(12, "main", "2026-11-30T10:00:00Z"), hosted], { 11: success(11, "2026-11-29T10:01:00Z") }, releases);
    expect(answer).toMatchObject({ status: "value", value: { production: { version: "b2b2b2b" }, platform: { name: "Vercel" }, freshness: { autoDeploy: true } } });
  });

  it("is released by hand once a workflow deploys a release after the platform's last deployment", async () => {
    const hosted = platformDeployment({ id: 11, sha: "b2b2b2b2b2b2", createdAt: "2026-11-29T10:00:00Z" });
    const answer = await readActions([byActions(12, "v1.1.0", "2026-11-30T10:00:00Z"), hosted], { 12: status(12, "success", "2026-11-30T10:01:00Z") }, RELEASES);
    expect(answer).toMatchObject({ status: "value", value: { production: { version: "v1.1.0" }, freshness: { autoDeploy: false } } });
  });
});

describe("getPlatformName", () => {
  it.each([
    ["vercel[bot]", "Vercel"],
    ["netlify[bot]", "Netlify"],
    ["cloudflare-workers-and-pages[bot]", "Cloudflare Pages"],
    ["other-host[bot]", "other-host"],
    ["", null],
    [null, null],
  ] as const)("names %s as %s", (login, name) => {
    expect(getPlatformName(login)).toBe(name);
  });
});
