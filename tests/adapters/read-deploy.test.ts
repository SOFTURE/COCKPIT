import { fakeFetch, type FakeFetchRoute } from "@softure-ai/testing";
import { describe, expect, it } from "vitest";
import { createDeployAdapter } from "../../src/adapters/deploy/deploy-adapter.ts";
import type { AdapterContext } from "../../src/adapters/contract.ts";
import { createForgeClient } from "../../src/forge/client.ts";
import { TEST_FORGE_API, type ScanAnswer } from "../support/fake-forge-routes.ts";
import { CLI_RELEASE_BODY, createReleaseBody, deployRun } from "../support/deploy-fixture.ts";

const PROJECT = { owner: "example-org", name: "kappa-app", branch: "main" };
const BASE = `${TEST_FORGE_API}/repos/example-org/kappa-app`;
const RUNS_URL = `${BASE}/actions/workflows/deploy.yml/runs?per_page=20`;
const RELEASES_URL = `${BASE}/releases?per_page=20`;
const RUN_URL = (id: number) => `https://github.com/example-org/kappa-app/actions/runs/${String(id)}`;

/** Reads no test scripts (compare, compose files) answer 404, as for a project without them. */
const NOT_FOUND_ELSEWHERE: FakeFetchRoute = { method: "GET", url: /.*/, status: 404, json: { message: "Not Found" }, repeat: true };

function readWith(runs: ScanAnswer, releases?: ScanAnswer, more: readonly FakeFetchRoute[] = []) {
  const routes: FakeFetchRoute[] = [{ method: "GET", url: RUNS_URL, ...runs }];
  if (releases !== undefined) {
    routes.push({ method: "GET", url: RELEASES_URL, ...releases });
  }
  routes.push(...more, NOT_FOUND_ELSEWHERE);
  const forge = fakeFetch(routes);
  const client = createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch });
  const latestRelease = getLatestRelease(releases);
  return { forge, read: () => createDeployAdapter().read({ client, project: PROJECT, latestRelease }) };
}

/** What the scan reads as the latest release (`releases/latest`) beside the scripted list. */
function getLatestRelease(releases: ScanAnswer | undefined): AdapterContext["latestRelease"] {
  if (releases !== undefined && !Array.isArray(releases.json)) {
    return { status: "not_readable" };
  }
  const listed = (releases?.json ?? []) as readonly { tag_name: string; draft?: boolean; prerelease?: boolean }[];
  const latest = listed.find((release) => release.draft !== true && release.prerelease !== true);
  return { status: "ok", value: latest === undefined ? null : { version: latest.tag_name, date: "2026-11-20", publishedAt: "2026-11-20T07:55:00Z" } };
}

const runsAnswer = (...runs: unknown[]): ScanAnswer => ({ json: { total_count: runs.length, workflow_runs: runs } });
const releasesAnswer = (...releases: { tag: string; body: string | null }[]): ScanAnswer => ({
  json: releases.map((release) => ({ tag_name: release.tag, body: release.body })),
});

/** What is stored for a project nothing deploys and that has no release. */
const NO_DEPLOY_VALUE = { production: null, last: null, waiting: null, freshness: { autoDeploy: false, lastDeploy: null, release: { kind: "none" } } };

describe("the deploy adapter", () => {
  it("shows no deploy for a project without a deploy workflow, platform deployments or a release, reading only those two", async () => {
    const { forge, read } = readWith({ status: 404, json: { message: "Not Found" } });
    await expect(read()).resolves.toEqual({ status: "value", value: NO_DEPLOY_VALUE });
    expect(forge.calls.map((call) => call.url)).toEqual([RUNS_URL, `${BASE}/deployments?per_page=100`]);
  });

  it("shows no deploy while the deploy workflow never ran and no platform deploys", async () => {
    const { forge, read } = readWith(runsAnswer());
    await expect(read()).resolves.toEqual({ status: "value", value: NO_DEPLOY_VALUE });
    expect(forge.calls.map((call) => call.url)).toEqual([RUNS_URL, `${BASE}/deployments?per_page=100`]);
  });

  it.each([
    ["refused", { status: 403, json: { message: "Resource not accessible by personal access token" } }, "runs_unreadable"],
    ["unavailable", { status: 502, json: { message: "Bad gateway" } }, "runs_unreadable"],
    ["not a list of runs", { json: { runs: "nope" } }, "runs_invalid"],
    ["linking elsewhere than the web", runsAnswer({ ...deployRun({ id: 1, event: "release", headBranch: "v1", createdAt: "2026-11-20T08:00:00Z", htmlUrl: "javascript:alert(1)" }) }), "runs_invalid"],
  ] as const)("is unknown when the runs are %s", async (_label, answer, reason) => {
    const { read } = readWith(answer);
    await expect(read()).resolves.toEqual({ status: "unknown", reason });
  });

  it("passes a forge rate limit on, so the scan stops", async () => {
    const { read } = readWith({ status: 429, json: { message: "slow down" }, headers: { "retry-after": "30" } });
    await expect(read()).resolves.toEqual({ status: "rate_limited", retryAfterSeconds: 30 });
  });

  it("names the tag of a passed release run when no release report exists", async () => {
    const run = deployRun({ id: 31, event: "release", headBranch: "v2.0.0", createdAt: "2026-11-20T08:00:00Z", htmlUrl: RUN_URL(31) });
    const { read } = readWith(runsAnswer(run), releasesAnswer({ tag: "v2.0.0", body: "Notes only." }));
    await expect(read()).resolves.toEqual({
      status: "value",
      value: {
        production: { version: "v2.0.0", at: "2026-11-20T08:00:00Z" },
        last: { result: "passed", version: "v2.0.0", verify: null, failedStep: null, url: RUN_URL(31), at: "2026-11-20T08:00:00Z" },
        waiting: { release: "v2.0.0", merged: null, secrets: null },
        freshness: expect.any(Object) as unknown,
      },
    });
  });

  it("ignores a newer deploy run of a fork's branch of the same name", async () => {
    const own = deployRun({ id: 31, event: "release", headBranch: "v2.0.0", createdAt: "2026-11-20T08:00:00Z", htmlUrl: RUN_URL(31) });
    const fork = {
      ...deployRun({ id: 32, event: "workflow_dispatch", headBranch: "main", createdAt: "2026-11-21T08:00:00Z", htmlUrl: RUN_URL(32) }),
      event: "pull_request",
      conclusion: "failure",
      head_repository: { full_name: "stranger/kappa-app" },
    };
    const { read } = readWith(runsAnswer(fork, own), releasesAnswer({ tag: "v2.0.0", body: "Notes only." }));
    await expect(read()).resolves.toMatchObject({ status: "value", value: { last: { result: "passed", version: "v2.0.0", url: RUN_URL(31) } } });
  });

  it("names the release tag a passed run started on that tag deployed, as a cut release dispatches it", async () => {
    const run = deployRun({ id: 32, event: "workflow_dispatch", headBranch: "v2026.11.30-2", createdAt: "2026-11-30T19:51:00Z", htmlUrl: RUN_URL(32) });
    const { read } = readWith(runsAnswer(run), releasesAnswer({ tag: "v2026.11.30-2", body: "Notes only." }));
    await expect(read()).resolves.toMatchObject({
      status: "value",
      value: {
        production: { version: "v2026.11.30-2", at: "2026-11-30T19:51:00Z" },
        last: { result: "passed", version: "v2026.11.30-2" },
      },
    });
  });

  it("never takes a branch a run was started on for the deployed version", async () => {
    const run = deployRun({ id: 33, event: "workflow_dispatch", headBranch: "main", createdAt: "2026-11-30T19:51:00Z", htmlUrl: RUN_URL(33) });
    const { read } = readWith(runsAnswer(run), releasesAnswer({ tag: "v2.0.0", body: "Notes only." }));
    await expect(read()).resolves.toMatchObject({ status: "value", value: { production: null, last: { result: "passed", version: null } } });
  });

  it("reads a failed redeploy from its report row while production keeps the earlier deploy", async () => {
    const runs = runsAnswer(
      deployRun({ id: 501, event: "release", headBranch: "v1.4.0", createdAt: "2026-11-10T09:00:00Z", htmlUrl: RUN_URL(501) }),
      deployRun({ id: 507, event: "workflow_dispatch", headBranch: "main", conclusion: "failure", createdAt: "2026-11-12T09:50:00Z", htmlUrl: RUN_URL(507) }),
    );
    const { read } = readWith(runs, releasesAnswer({ tag: "v1.4.0", body: CLI_RELEASE_BODY }));
    await expect(read()).resolves.toEqual({
      status: "value",
      value: {
        production: { version: "v1.4.0", at: "2026-11-10T09:12:00Z" },
        last: { result: "failed", version: "v1.4.0", verify: "skipped", failedStep: "migrate", url: RUN_URL(507), at: "2026-11-12T09:50:00Z" },
        waiting: { release: "v1.4.0", merged: null, secrets: null },
        freshness: expect.any(Object) as unknown,
      },
    });
  });

  it("takes production from the newest deployed production row across releases, never from staging", async () => {
    const runs = runsAnswer(deployRun({ id: 40, event: "workflow_dispatch", headBranch: "main", createdAt: "2026-11-21T10:00:00Z", htmlUrl: RUN_URL(40) }));
    const releases = releasesAnswer(
      { tag: "v3.1.0", body: createReleaseBody([{ when: "2026-11-21 10:05", result: "deployed", environment: "staging", verify: "success", runUrl: RUN_URL(40) }]) },
      { tag: "v3.0.0", body: createReleaseBody([{ when: "2026-11-15 12:00", result: "deployed", verify: "success", runUrl: RUN_URL(35) }]) },
      { tag: "v2.9.0", body: null },
    );
    const { read } = readWith(runs, releases);
    await expect(read()).resolves.toMatchObject({
      status: "value",
      value: { production: { version: "v3.0.0", at: "2026-11-15T12:00:00Z" }, last: { result: "passed", version: "v3.1.0", verify: "passed" } },
    });
  });

  it("shows a running deploy without a verification yet", async () => {
    const runs = runsAnswer(
      deployRun({ id: 51, event: "release", headBranch: "v1.1.0", status: "in_progress", createdAt: "2026-11-22T10:00:00Z", htmlUrl: RUN_URL(51) }),
      deployRun({ id: 50, event: "release", headBranch: "v1.0.0", createdAt: "2026-11-21T10:00:00Z", htmlUrl: RUN_URL(50) }),
    );
    const { read } = readWith(runs, releasesAnswer());
    await expect(read()).resolves.toEqual({
      status: "value",
      value: {
        production: { version: "v1.0.0", at: "2026-11-21T10:00:00Z" },
        last: { result: "running", version: "v1.1.0", verify: null, failedStep: null, url: RUN_URL(51), at: "2026-11-22T10:00:00Z" },
        waiting: { release: null, merged: null, secrets: null },
        freshness: expect.any(Object) as unknown,
      },
    });
  });

  it("answers from the runs alone when the releases cannot be read", async () => {
    const runs = runsAnswer(deployRun({ id: 60, event: "workflow_dispatch", headBranch: "main", conclusion: "cancelled", createdAt: "2026-11-22T10:00:00Z", htmlUrl: RUN_URL(60) }));
    const { read } = readWith(runs, { status: 403, json: { message: "Forbidden" } });
    await expect(read()).resolves.toEqual({
      status: "value",
      value: {
        production: null,
        last: { result: "cancelled", version: null, verify: null, failedStep: null, url: RUN_URL(60), at: "2026-11-22T10:00:00Z" },
        waiting: { release: null, merged: null, secrets: null },
        freshness: expect.any(Object) as unknown,
      },
    });
  });

  describe("what waits for the next deploy", () => {
    const COMPARE_URL = (tag: string) => `${BASE}/compare/${tag}...main`;
    const COMPOSE_URL = (ref: string) => `${BASE}/contents/docker/prod/docker-compose.yml?ref=${ref}`;
    const composeAnswer = (text: string): ScanAnswer => ({ json: { type: "file", encoding: "base64", content: Buffer.from(text, "utf8").toString("base64") } });
    const compareAnswer = (aheadBy: number, ...messages: string[]): ScanAnswer => ({
      json: { ahead_by: aheadBy, behind_by: 0, files: [{ filename: "docker/prod/docker-compose.yml", status: "modified" }], commits: messages.map((message, index) => ({ sha: `c${String(index)}`, commit: { message }, parents: [{ sha: `c${String(index - 1)}` }] })) },
    });
    const DEPLOYED_COMPOSE = "services:\n  app:\n    environment:\n      DATABASE_URL: ${DATABASE_URL:?}\n";
    const run = deployRun({ id: 90, event: "release", headBranch: "v1.0.0", createdAt: "2026-11-20T08:00:00Z", htmlUrl: RUN_URL(90) });

    function readWaiting(more: FakeFetchRoute[], releases: ScanAnswer = releasesAnswer({ tag: "v1.0.0", body: null })) {
      return readWith(runsAnswer(run), releases, more);
    }

    it("counts the pull requests merged since the newest release and names the secrets added since the deployed tag", async () => {
      const { forge, read } = readWaiting([
        {
          method: "GET",
          url: COMPARE_URL("v1.0.0"),
          ...compareAnswer(4, "Merge pull request #12 from example-org/a\n\nBody", "Add search (#13)", "Fix typo", "Merge pull request #12 from example-org/a"),
        },
        { method: "GET", url: COMPOSE_URL("main"), ...composeAnswer(`${DEPLOYED_COMPOSE}      MAIL_KEY: \${MAIL_KEY:?}\n`) },
        { method: "GET", url: COMPOSE_URL("v1.0.0"), ...composeAnswer(DEPLOYED_COMPOSE) },
      ]);
      await expect(read()).resolves.toMatchObject({
        status: "value",
        value: { waiting: { release: "v1.0.0", merged: { count: 2, isLowerBound: false }, secrets: { since: "v1.0.0", added: ["MAIL_KEY"] } } },
      });
      expect(forge.calls).toHaveLength(5);
    });

    it("says nothing waits for an app whose main branch matches its release", async () => {
      const { read } = readWaiting([
        { method: "GET", url: COMPARE_URL("v1.0.0"), ...compareAnswer(0) },
        { method: "GET", url: COMPOSE_URL("main"), ...composeAnswer(DEPLOYED_COMPOSE) },
        { method: "GET", url: COMPOSE_URL("v1.0.0"), ...composeAnswer(DEPLOYED_COMPOSE) },
      ]);
      await expect(read()).resolves.toMatchObject({
        value: { waiting: { release: "v1.0.0", merged: { count: 0, isLowerBound: false }, secrets: { since: "v1.0.0", added: [] } } },
      });
    });

    it("reads the compose file once when it did not change since the deployed release", async () => {
      const { forge, read } = readWaiting([
        { method: "GET", url: COMPARE_URL("v1.0.0"), json: { ahead_by: 0, behind_by: 0, commits: [], files: [] } },
        { method: "GET", url: COMPOSE_URL("main"), ...composeAnswer(DEPLOYED_COMPOSE) },
      ]);
      await expect(read()).resolves.toMatchObject({ value: { waiting: { secrets: { since: "v1.0.0", added: [] } } } });
      expect(forge.calls.filter((call) => call.url.includes("/contents/")).map((call) => call.url)).toEqual([COMPOSE_URL("main")]);
    });

    it("leaves the secrets unknown for an app without a compose file", async () => {
      const { read } = readWaiting([{ method: "GET", url: COMPARE_URL("v1.0.0"), json: { ahead_by: 0, behind_by: 0, commits: [], files: [] } }]);
      await expect(read()).resolves.toMatchObject({ value: { waiting: { secrets: null } } });
    });

    it("marks the count a lower bound when the forge lists fewer commits than the branch is ahead", async () => {
      const { read } = readWaiting([{ method: "GET", url: COMPARE_URL("v1.0.0"), ...compareAnswer(300, "One (#1)", "Two (#2)") }]);
      await expect(read()).resolves.toMatchObject({ value: { waiting: { merged: { count: 2, isLowerBound: true }, secrets: null } } });
    });

    it("compares against the newest published release, skipping a draft", async () => {
      const releases: ScanAnswer = { json: [{ tag_name: "v1.1.0", body: null, draft: true }, { tag_name: "v1.0.0", body: null, draft: false }] };
      const { read } = readWaiting([{ method: "GET", url: COMPARE_URL("v1.0.0"), ...compareAnswer(1, "One (#1)") }], releases);
      await expect(read()).resolves.toMatchObject({ value: { waiting: { release: "v1.0.0", merged: { count: 1 } } } });
    });

    it("leaves the secrets unknown when the compose file at the deployed tag cannot be read", async () => {
      const { read } = readWaiting([
        { method: "GET", url: COMPOSE_URL("main"), ...composeAnswer(DEPLOYED_COMPOSE) },
        { method: "GET", url: COMPOSE_URL("v1.0.0"), status: 403, json: { message: "Forbidden" } },
      ]);
      await expect(read()).resolves.toMatchObject({ status: "value", value: { waiting: { release: "v1.0.0", merged: null, secrets: null } } });
    });

    it("reads no compose file without a tag in production", async () => {
      const failed = deployRun({ id: 91, event: "release", headBranch: "v1.0.0", conclusion: "failure", createdAt: "2026-11-20T08:00:00Z", htmlUrl: RUN_URL(91) });
      const { forge, read } = readWith(runsAnswer(failed), releasesAnswer({ tag: "v1.0.0", body: null }), [
        { method: "GET", url: COMPARE_URL("v1.0.0"), ...compareAnswer(0) },
      ]);
      await expect(read()).resolves.toMatchObject({ value: { production: null, waiting: { merged: { count: 0 }, secrets: null } } });
      expect(forge.calls.some((call) => call.url.includes("/contents/"))).toBe(false);
    });

    it("passes a rate limit on any of its reads on, so the scan stops", async () => {
      const { read } = readWaiting([
        { method: "GET", url: COMPARE_URL("v1.0.0"), ...compareAnswer(0) },
        { method: "GET", url: COMPOSE_URL("main"), status: 429, json: { message: "slow down" }, headers: { "retry-after": "12" } },
      ]);
      await expect(read()).resolves.toEqual({ status: "rate_limited", retryAfterSeconds: 12 });
    });
  });
});
