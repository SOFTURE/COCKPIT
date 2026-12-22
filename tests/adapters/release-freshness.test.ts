import { fakeFetch, type FakeFetchRoute } from "@softure-ai/testing";
import { describe, expect, it } from "vitest";
import type { AdapterContext } from "../../src/adapters/contract.ts";
import { createDeployAdapter } from "../../src/adapters/deploy/deploy-adapter.ts";
import { deployStateSchema } from "../../src/adapters/deploy/deploy-state.ts";
import type { ReleaseFreshness, Unreleased } from "../../src/adapters/deploy/freshness-state.ts";
import { createForgeClient } from "../../src/forge/client.ts";
import { createReleaseBody, deployRun, platformDeployment, platformStatus } from "../support/deploy-fixture.ts";
import { TEST_FORGE_API, type ScanAnswer } from "../support/fake-forge-routes.ts";

const PROJECT = { owner: "example-org", name: "kappa-app", branch: "main" };
const BASE = `${TEST_FORGE_API}/repos/example-org/kappa-app`;
const COMPARE_URL = `${BASE}/compare/v1.0.0...main`;
const LOCKFILE_URL = (ref: string) => `${BASE}/contents/package-lock.json?ref=${ref}`;
const RUN_URL = (id: number) => `https://github.com/example-org/kappa-app/actions/runs/${String(id)}`;
const PUBLISHED_AT = "2026-11-20T07:55:00Z";
const RELEASE: AdapterContext["latestRelease"] = { status: "ok", value: { version: "v1.0.0", date: "2026-11-20", publishedAt: PUBLISHED_AT } };
const NOT_FOUND: ScanAnswer = { status: 404, json: { message: "Not Found" } };
const REFUSED: ScanAnswer = { status: 403, json: { message: "Resource not accessible by personal access token" } };

interface Answers {
  readonly release?: AdapterContext["latestRelease"];
  /** Of the deploy workflow; none unless set (a library). */
  readonly runs?: readonly ReturnType<typeof deployRun>[];
  readonly releases?: readonly { readonly tag_name: string; readonly body: string | null }[];
  readonly compare?: ScanAnswer;
  readonly releasedLockfile?: ScanAnswer;
  readonly currentLockfile?: ScanAnswer;
  readonly more?: readonly FakeFetchRoute[];
}

function readWith(answers: Answers) {
  const routes: FakeFetchRoute[] = [...(answers.more ?? [])];
  if (answers.runs !== undefined) {
    routes.push({ method: "GET", url: `${BASE}/actions/workflows/deploy.yml/runs?per_page=20`, json: { workflow_runs: answers.runs } });
    routes.push({ method: "GET", url: `${BASE}/releases?per_page=20`, json: answers.releases ?? [{ tag_name: "v1.0.0", body: null }] });
  }
  routes.push({ method: "GET", url: COMPARE_URL, ...(answers.compare ?? compare({})) });
  routes.push({ method: "GET", url: LOCKFILE_URL("v1.0.0"), ...(answers.releasedLockfile ?? NOT_FOUND) });
  routes.push({ method: "GET", url: LOCKFILE_URL("main"), ...(answers.currentLockfile ?? NOT_FOUND) });
  routes.push({ method: "GET", url: /.*/, ...NOT_FOUND, repeat: true });
  const forge = fakeFetch(routes);
  const client = createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch });
  return { forge, read: () => createDeployAdapter().read({ client, project: PROJECT, latestRelease: answers.release ?? RELEASE }) };
}

async function getFreshness(answers: Answers): Promise<ReleaseFreshness> {
  const read = await readWith(answers).read();
  // What is stored must read back: the value goes through its own schema.
  const state = deployStateSchema.parse(read.status === "value" ? read.value : undefined);
  if (state.freshness === undefined) throw new Error("getFreshness: no freshness was stored");
  return state.freshness;
}

async function getUnreleased(answers: Answers): Promise<Unreleased> {
  const { release } = await getFreshness(answers);
  if (release.kind !== "published") throw new Error(`getUnreleased: the release is ${release.kind}`);
  return release.unreleased;
}

interface FixtureCompare {
  readonly messages?: readonly string[];
  readonly aheadBy?: number;
  readonly behindBy?: number;
  readonly files?: readonly unknown[];
}

function compare({ messages = [], aheadBy = messages.length, behindBy = 0, files = [] }: FixtureCompare): ScanAnswer {
  return {
    json: {
      ahead_by: aheadBy,
      behind_by: behindBy,
      commits: messages.map((message, index) => ({ sha: `c${String(index)}`, commit: { message }, parents: [{ sha: `c${String(index - 1)}` }] })),
      files,
    },
  };
}

const LOCKFILE_CHANGED = { filename: "package-lock.json", status: "modified" };
const lockfile = (packages: Record<string, unknown>): ScanAnswer => ({ json: { lockfileVersion: 3, packages } });
const archived = (change: string, item: string) => ({ filename: `context/archive/2026-11-24-${change}/change.md`, status: "added", patch: `@@ -0,0 +1,2 @@\n+roadmap_item: ${item}\n+---` });
const NOTHING: Unreleased = { pullRequests: { count: 0, isLowerBound: false, hasSecurityFix: false }, items: { count: 0, isLowerBound: false }, packages: [] };

describe("what is merged but not released", () => {
  it("counts pull requests and roadmap items for a library with releases only", async () => {
    const freshness = await getFreshness({
      compare: compare({ messages: ["fix(security): escape labels (#1)", "Add search (#2)", "docs(roadmap): sync after merge"], files: [archived("search", "OM-4")] }),
    });
    expect(freshness).toEqual({
      autoDeploy: false,
      lastDeploy: null,
      release: {
        kind: "published",
        tag: "v1.0.0",
        publishedAt: PUBLISHED_AT,
        unreleased: { pullRequests: { count: 2, isLowerBound: false, hasSecurityFix: true }, items: { count: 1, isLowerBound: false }, packages: [] },
      },
    });
  });

  it("is nothing on a main branch that matches the release, without reading a lockfile", async () => {
    const { forge, read } = readWith({});
    await expect(read()).resolves.toMatchObject({ value: { freshness: { release: { unreleased: NOTHING } } } });
    expect(forge.calls.some((call) => call.url.includes("package-lock.json"))).toBe(false);
  });

  it("marks what the forge cut short a lower bound", async () => {
    const files = Array.from({ length: 300 }, (_, index) => ({ filename: `src/file-${String(index)}.ts`, status: "added" }));
    await expect(getUnreleased({ compare: compare({ messages: ["One (#1)"], aheadBy: 400, files }) })).resolves.toMatchObject({
      pullRequests: { count: 1, isLowerBound: true },
      items: { count: 0, isLowerBound: true },
    });
  });

  it("marks the items a lower bound when an archived change does not show its own", async () => {
    const files = [archived("search", "OM-4"), { filename: "context/archive/2026-11-24-large/change.md", status: "added" }];
    await expect(getUnreleased({ compare: compare({ files }) })).resolves.toMatchObject({ items: { count: 1, isLowerBound: true } });
  });

  it.each([
    ["refused", REFUSED],
    ["missing", NOT_FOUND],
    ["invalid", { json: { commits: "none" } }],
  ])("leaves the pull requests and the items unknown when the comparison is %s, and still reads the packages", async (_label, answer) => {
    const versions = { "node_modules/@softure-ai/ui": { version: "0.3.0" } };
    await expect(getUnreleased({ compare: answer, releasedLockfile: lockfile(versions), currentLockfile: lockfile(versions) })).resolves.toEqual({
      pullRequests: null,
      items: null,
      packages: [],
    });
  });
});

describe("the unreleased packages", () => {
  const changed = compare({ messages: ["Bump (#1)"], files: [LOCKFILE_CHANGED] });

  it("lists bumped, added and removed SOFTURE packages by name, never an unchanged or another one", async () => {
    const unreleased = await getUnreleased({
      compare: changed,
      releasedLockfile: lockfile({
        "": { version: "1.0.0" },
        "node_modules/@softure-ai/ui": { version: "0.3.0" },
        "node_modules/@softure-ai/auth": { version: "1.2.0" },
        "node_modules/@softure-ai/jobs": { version: "0.1.0" },
        "node_modules/zod": { version: "4.0.0" },
      }),
      currentLockfile: lockfile({
        "node_modules/@softure-ai/ui": { version: "0.4.0" },
        "node_modules/@softure-ai/auth": { version: "1.2.0" },
        "node_modules/@softure-ai/deploy": { version: "0.7.0" },
        "node_modules/zod": { version: "4.1.0" },
        // Another package's own copy, and a workspace link, are no package of the project.
        "node_modules/other/node_modules/@softure-ai/core": { version: "0.9.0" },
        "node_modules/@softure-ai/local": { link: true },
      }),
    });
    expect(unreleased.packages).toEqual([
      { name: "@softure-ai/deploy", released: null, current: "0.7.0" },
      { name: "@softure-ai/jobs", released: "0.1.0", current: null },
      { name: "@softure-ai/ui", released: "0.3.0", current: "0.4.0" },
    ]);
  });

  it("counts the routine's pull request as packages only", async () => {
    const unreleased = await getUnreleased({
      compare: compare({ messages: ["chore(deps): bump SOFTURE packages (2026-11-24) (#1)"], files: [LOCKFILE_CHANGED] }),
      releasedLockfile: lockfile({ "node_modules/@softure-ai/ui": { version: "0.3.0" } }),
      currentLockfile: lockfile({ "node_modules/@softure-ai/ui": { version: "0.4.0" } }),
    });
    expect(unreleased).toMatchObject({ pullRequests: { count: 0 }, packages: [{ name: "@softure-ai/ui" }] });
  });

  it("reads the lockfiles of a tag the main branch does not contain, whatever files are listed", async () => {
    const unreleased = await getUnreleased({
      compare: compare({ messages: ["One (#1)"], behindBy: 1 }),
      releasedLockfile: lockfile({ "node_modules/@softure-ai/ui": { version: "0.3.1" } }),
      currentLockfile: lockfile({ "node_modules/@softure-ai/ui": { version: "0.3.0" } }),
    });
    expect(unreleased.packages).toEqual([{ name: "@softure-ai/ui", released: "0.3.1", current: "0.3.0" }]);
  });

  const LOCKED = lockfile({ "node_modules/@softure-ai/ui": { version: "0.4.0" } });
  it.each([
    ["no lockfile at all", NOT_FOUND, NOT_FOUND, []],
    ["no lockfile at the tag", NOT_FOUND, LOCKED, null],
    ["no lockfile on the main branch", LOCKED, NOT_FOUND, null],
    ["a refused lockfile", REFUSED, LOCKED, null],
    ["both lockfiles refused", REFUSED, REFUSED, null],
    ["an invalid lockfile", LOCKED, { json: { packages: ["nope"] } }, null],
  ] as const)("with %s are %#", async (_label, releasedLockfile, currentLockfile, packages) => {
    const unreleased = await getUnreleased({ compare: changed, releasedLockfile, currentLockfile });
    expect(unreleased).toEqual({ pullRequests: { count: 1, isLowerBound: false, hasSecurityFix: false }, items: { count: 0, isLowerBound: false }, packages });
  });
});

describe("the last release", () => {
  it("is none without a published one (a draft or a prerelease is none), reading nothing more", async () => {
    const { forge, read } = readWith({ release: { status: "ok", value: null }, runs: [] });
    await expect(read()).resolves.toMatchObject({ value: { freshness: { release: { kind: "none" } } } });
    expect(forge.calls.some((call) => call.url.includes("/compare/") || call.url.includes("package-lock.json"))).toBe(false);
  });

  it.each(["not_readable", "unavailable"] as const)("is unknown when the scan found it %s", async (status) => {
    await expect(getFreshness({ release: { status } })).resolves.toMatchObject({ release: { kind: "unknown" } });
  });

  it("is the scan's, never a newer prerelease of the list", async () => {
    const run = deployRun({ id: 1, event: "release", headBranch: "v1.0.0", createdAt: "2026-11-20T08:00:00Z", htmlUrl: RUN_URL(1) });
    const { read } = readWith({ runs: [run], releases: [{ tag_name: "v1.1.0-beta.1", body: null }, { tag_name: "v1.0.0", body: null }] });
    await expect(read()).resolves.toMatchObject({ value: { waiting: { release: "v1.0.0" }, freshness: { release: { tag: "v1.0.0" } } } });
  });

  it("keeps a publication time the forge did not give unknown", async () => {
    await expect(getFreshness({ release: { status: "ok", value: { version: "v1.0.0", date: null, publishedAt: null } } })).resolves.toMatchObject({
      release: { kind: "published", publishedAt: null },
    });
  });
});

describe("how the project deploys", () => {
  const pushRun = deployRun({ id: 2, event: "push", headBranch: "main", createdAt: "2026-11-21T08:00:00Z", htmlUrl: RUN_URL(2) });
  const releaseRun = deployRun({ id: 1, event: "release", headBranch: "v1.0.0", createdAt: "2026-11-20T08:00:00Z", htmlUrl: RUN_URL(1) });

  it("is on merge when its deploy workflow runs on a push to the main branch", async () => {
    await expect(getFreshness({ runs: [pushRun] })).resolves.toMatchObject({ autoDeploy: true, lastDeploy: { result: "passed", at: "2026-11-21T08:00:00Z" } });
  });

  it.each([
    ["on a release", [releaseRun]],
    ["on both", [pushRun, releaseRun]],
    ["on a push of another branch", [{ ...pushRun, head_branch: "staging" }]],
    ["by hand on the main branch", [{ ...pushRun, event: "workflow_dispatch" as const }]],
  ])("is not on merge when it runs %s", async (_label, runs) => {
    await expect(getFreshness({ runs })).resolves.toMatchObject({ autoDeploy: false });
  });

  it("is on merge for a hosting platform, whose release still counts", async () => {
    const platform: FakeFetchRoute[] = [
      { method: "GET", url: `${BASE}/deployments?per_page=100`, json: [platformDeployment({ id: 9, sha: "a1a1a1a1a1", createdAt: "2026-11-22T10:00:00Z" })] },
      { method: "GET", url: `${BASE}/deployments/9/statuses?per_page=1`, json: [platformStatus({ state: "success", createdAt: "2026-11-22T10:01:00Z", logUrl: "https://platform.example.test/9" })] },
    ];
    await expect(getFreshness({ more: platform, compare: compare({ messages: ["One (#1)"] }) })).resolves.toMatchObject({
      autoDeploy: true,
      lastDeploy: { result: "passed", at: "2026-11-22T10:01:00Z" },
      release: { unreleased: { pullRequests: { count: 1 } } },
    });
  });

  it("takes the last production deploy, not a newer one to staging, and keeps a failure", async () => {
    const staging = deployRun({ id: 40, event: "workflow_dispatch", headBranch: "main", createdAt: "2026-11-23T10:00:00Z", htmlUrl: RUN_URL(40) });
    const failed = deployRun({ id: 39, event: "release", headBranch: "v1.0.0", conclusion: "failure", createdAt: "2026-11-22T10:00:00Z", htmlUrl: RUN_URL(39) });
    const body = createReleaseBody([{ when: "2026-11-23 10:05", result: "deployed", environment: "staging", verify: "success", runUrl: RUN_URL(40) }]);
    await expect(getFreshness({ runs: [staging, failed], releases: [{ tag_name: "v1.0.0", body }] })).resolves.toMatchObject({
      lastDeploy: { result: "failed", at: "2026-11-22T10:00:00Z" },
    });
  });
});

describe("a rate limit", () => {
  const LIMITED: ScanAnswer = { status: 429, json: { message: "slow down" }, headers: { "retry-after": "12" } };
  const run = deployRun({ id: 1, event: "release", headBranch: "v1.0.0", createdAt: "2026-11-20T08:00:00Z", htmlUrl: RUN_URL(1) });

  it.each([
    ["the comparison of a library", { compare: LIMITED }],
    ["the comparison of a deployed app", { runs: [run], compare: LIMITED }],
    ["the lockfile at the tag", { compare: compare({ files: [LOCKFILE_CHANGED] }), releasedLockfile: LIMITED }],
    ["the lockfile on the main branch", { compare: compare({ files: [LOCKFILE_CHANGED] }), currentLockfile: LIMITED }],
  ])("on %s stops the scan", async (_label, answers) => {
    await expect(readWith(answers).read()).resolves.toEqual({ status: "rate_limited", retryAfterSeconds: 12 });
  });
});
