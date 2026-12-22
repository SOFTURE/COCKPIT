import { fakeFetch } from "@softure-ai/testing";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { claimAnswer, findAnswers, markAnswersSent, type NewAnswer } from "../../modules/projects/answers.ts";
import { claimSend, findSends, markSendDispatched, saveBroadcast } from "../../modules/projects/broadcasts.ts";
import { deleteRepository, insertRepository } from "../../modules/projects/queries.ts";
import { findAdapterReads } from "../../modules/adapters/reads.ts";
import { setRepositoryHealthFolder } from "../../modules/projects/health-folder.ts";
import { findForgeFacts } from "../../modules/overview/facts.ts";
import { findReads } from "../../modules/projects/reads.ts";
import type { AdapterRead, ProjectAdapter } from "../../src/adapters/contract.ts";
import { createForgeClient } from "../../src/forge/client.ts";
import { scanProjects } from "../../src/scan/scan-projects.ts";
import { captureLogs } from "../support/capture-logs.ts";
import { NO_DOCTOR, NO_MERGES, NO_RELEASE, NO_RUNS, scanRoutes, TEST_FORGE_API } from "../support/fake-forge-routes.ts";
import { createStateFixture } from "../support/state-fixture.ts";
import { createTestContext, TEST_START, type TestContext } from "../support/test-context.ts";

/** A project without releases, workflow runs or a doctor check run. */
const NO_FACTS = { release: NO_RELEASE, runs: NO_RUNS, doctor: NO_DOCTOR, merges: NO_MERGES };

const ISSUE = {
  number: 7,
  title: "COCKPIT command: pick the mail provider",
  state: "open",
  body: "yes",
  html_url: "https://forge.example.test/example-org/alpha-app/issues/7",
  created_at: "2026-11-01T10:00:00Z",
  closed_at: null,
};

async function watch(context: TestContext, fullName: string) {
  await insertRepository(context.db, {
    key: fullName,
    fullName,
    defaultBranch: "main",
    hasState: true,
    missingPermissions: [],
    checkedAt: TEST_START,
  });
}

async function readsByKey(context: TestContext) {
  const reads = await findReads(context.db);
  if (!reads.ok) {
    throw new Error("reads must load");
  }
  return Object.fromEntries(reads.value.map((read) => [read.key, read]));
}

describe("scanProjects", () => {
  let context: TestContext;

  beforeEach(async () => {
    context = await createTestContext();
    for (const name of ["example-org/alpha-app", "example-org/beta-app", "example-org/gamma-app"]) {
      await watch(context, name);
    }
  });

  afterEach(async () => {
    await context.database.close();
  });

  it("stores a state with characters PostgreSQL refuses, so the projects after it are still read", async () => {
    const forge = fakeFetch([
      ...scanRoutes("example-org/alpha-app", { state: { json: createStateFixture({ project: "alpha\u0000\ud800app" }) }, issues: { json: [] }, ...NO_FACTS }),
      ...scanRoutes("example-org/beta-app", { state: { json: createStateFixture() }, issues: { json: [] }, ...NO_FACTS }),
      ...scanRoutes("example-org/gamma-app", { state: { json: createStateFixture() }, issues: { json: [] }, ...NO_FACTS }),
    ]);
    const client = createForgeClient({ token: "test-token", baseUrl: TEST_FORGE_API, fetch: forge.fetch });

    expect(await scanProjects({ db: context.db, client, clock: context.clock })).toEqual({ ok: true, value: { kind: "done", summary: { read: 3, failed: 0 } } });
    const reads = await readsByKey(context);
    expect(reads["example-org/alpha-app"]?.state).toMatchObject({ project: "alpha\ufffd\ufffdapp" });
    expect(reads["example-org/gamma-app"]?.status).toBe("ok");
  });

  it("reads every project, records the failing one with its reason and goes on", async () => {
    const forge = fakeFetch([
      ...scanRoutes("example-org/alpha-app", { state: { json: createStateFixture() }, issues: { json: [ISSUE] }, ...NO_FACTS }),
      ...scanRoutes("example-org/beta-app", { state: { status: 503, json: { message: "down" } }, issues: { status: 503, json: {} }, ...NO_FACTS }),
      ...scanRoutes("example-org/gamma-app", { state: { json: createStateFixture({ project: "gamma-app" }) }, issues: { json: [] }, ...NO_FACTS }),
    ]);
    const client = createForgeClient({ token: "test-token", baseUrl: TEST_FORGE_API, fetch: forge.fetch });

    const outcome = await scanProjects({ db: context.db, client, clock: context.clock });

    expect(outcome).toEqual({ ok: true, value: { kind: "done", summary: { read: 2, failed: 1 } } });
    const reads = await readsByKey(context);
    expect(reads["example-org/alpha-app"]).toMatchObject({ status: "ok", issuesStatus: "ok", readAt: TEST_START, lastGoodAt: TEST_START });
    expect(reads["example-org/alpha-app"]?.issues).toEqual([
      { number: 7, title: ISSUE.title, state: "open", body: "yes", url: ISSUE.html_url, createdAt: ISSUE.created_at, closedAt: null },
    ]);
    expect(reads["example-org/beta-app"]).toMatchObject({ status: "unavailable", state: null, lastGoodAt: null });
    expect(reads["example-org/gamma-app"]).toMatchObject({ status: "ok" });
    expect(forge.calls.every((call) => call.method === "GET")).toBe(true);
    forge.expectAllUsed();
  });

  it("skips a project removed while the scan runs and reads the rest", async () => {
    const forge = fakeFetch([
      ...scanRoutes("example-org/alpha-app", { state: { json: createStateFixture() }, issues: { json: [] }, ...NO_FACTS }),
      ...scanRoutes("example-org/beta-app", { state: { json: createStateFixture({ project: "beta-app" }) }, issues: { json: [] }, ...NO_FACTS }),
      ...scanRoutes("example-org/gamma-app", { state: { json: createStateFixture({ project: "gamma-app" }) }, issues: { json: [] }, ...NO_FACTS }),
    ]);
    const client = createForgeClient({ token: "test-token", baseUrl: TEST_FORGE_API, fetch: forge.fetch });
    const progress: number[] = [];

    const outcome = await scanProjects({
      db: context.db,
      client,
      clock: context.clock,
      onProgress: async (done) => {
        progress.push(done);
        if (done === 1) {
          await deleteRepository(context.db, "example-org/beta-app");
        }
      },
    });

    expect(outcome).toEqual({ ok: true, value: { kind: "done", summary: { read: 2, failed: 0 } } });
    expect(Object.keys(await readsByKey(context)).sort()).toEqual(["example-org/alpha-app", "example-org/gamma-app"]);
    expect(progress).toEqual([0, 1, 2, 3]);
  });

  it("marks an answer done once its own issue is closed, whatever labels the issue carries (#166)", async () => {
    const answerTo = (entryId: string): NewAnswer => ({
      repositoryKey: "example-org/alpha-app",
      fullName: "example-org/alpha-app",
      entryId,
      entryText: `Entry ${entryId}`,
      entryKind: "decision",
      entrySource: "context/foundation/roadmap.md",
      entryItem: null,
      answer: "yes",
      note: null,
      answeredBy: "owner",
      answeredByName: "Ada Example",
      answeredAt: TEST_START,
    });
    // #21 was created under an older label and is closed; #22 is open; #7 is in the labelled list and open.
    for (const [entryId, issueNumber] of [["e1", 21], ["e2", 22], ["e3", 7]] as const) {
      const claimed = await claimAnswer(context.db, answerTo(entryId));
      if (!claimed.ok || claimed.value.kind !== "claimed") {
        throw new Error("the answer must be claimed");
      }
      await markAnswersSent(context.db, [claimed.value.id], { number: issueNumber, url: `https://forge.example.test/example-org/alpha-app/issues/${String(issueNumber)}` });
    }
    const base = `${TEST_FORGE_API}/repos/example-org/alpha-app/issues`;
    const forge = fakeFetch([
      ...scanRoutes("example-org/alpha-app", { state: { json: createStateFixture() }, issues: { json: [ISSUE] }, ...NO_FACTS }),
      { method: "GET", url: `${base}/21`, json: { state: "closed", closed_at: "2026-11-24T08:00:00Z", labels: [{ name: "owner-word" }] } },
      { method: "GET", url: `${base}/22`, json: { state: "open", closed_at: null, labels: [] } },
      ...scanRoutes("example-org/beta-app", { state: { json: createStateFixture() }, issues: { json: [] }, ...NO_FACTS }),
      ...scanRoutes("example-org/gamma-app", { state: { json: createStateFixture() }, issues: { json: [] }, ...NO_FACTS }),
    ]);

    await scanProjects({ db: context.db, client: createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch }), clock: context.clock });

    const stored = await findAnswers(context.db);
    if (!stored.ok) {
      throw new Error("answers must load");
    }
    expect(stored.value.map((answer) => [answer.issueNumber, answer.issueClosedAt])).toEqual([
      [21, new Date("2026-11-24T08:00:00Z")],
      [22, null],
      [7, null],
    ]);
    forge.expectAllUsed();

    // A closed answer is not read again; the open one is.
    const again = fakeFetch([
      ...scanRoutes("example-org/alpha-app", { state: { json: createStateFixture() }, issues: { json: [{ ...ISSUE, state: "closed", closed_at: "2026-11-25T09:00:00Z" }] }, ...NO_FACTS }),
      { method: "GET", url: `${base}/22`, json: { state: "open", closed_at: null } },
      ...scanRoutes("example-org/beta-app", { state: { json: createStateFixture() }, issues: { json: [] }, ...NO_FACTS }),
      ...scanRoutes("example-org/gamma-app", { state: { json: createStateFixture() }, issues: { json: [] }, ...NO_FACTS }),
    ]);
    await scanProjects({ db: context.db, client: createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: again.fetch }), clock: context.clock });
    const after = await findAnswers(context.db);
    expect(after.ok && after.value.map((answer) => [answer.issueNumber, answer.issueClosedAt])).toEqual([
      [21, new Date("2026-11-24T08:00:00Z")],
      [22, null],
      [7, new Date("2026-11-25T09:00:00Z")],
    ]);
    expect(again.calls.filter((call) => call.url.endsWith("/issues/21"))).toEqual([]);
    again.expectAllUsed();
  });

  it("logs each project's outcome, a warning for the failing one, and the scan's summary", async () => {
    const forge = fakeFetch([
      ...scanRoutes("example-org/alpha-app", { state: { json: createStateFixture() }, issues: { json: [] }, ...NO_FACTS }),
      ...scanRoutes("example-org/beta-app", { state: { status: 503, json: { message: "down" } }, issues: { status: 503, json: {} }, ...NO_FACTS }),
      ...scanRoutes("example-org/gamma-app", { state: { json: createStateFixture() }, issues: { json: [] }, ...NO_FACTS }),
    ]);
    const unknown: ProjectAdapter = { id: "health", read: () => Promise.resolve({ status: "unknown", reason: "backend_refused" }) };
    const logs = captureLogs();
    try {
      await scanProjects({ db: context.db, client: createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch }), clock: context.clock, adapters: [unknown] });
      const failed = logs.find("scan: project read failed");
      expect(failed).toHaveLength(3);
      expect(failed.find((line) => line.includes("example-org/beta-app"))).toContain("status=unavailable");
      expect(failed[0]).toContain("adapter_health=unknown:backend_refused");
      expect(logs.find("scan: scan finished")[0]).toContain("read=2 failed=1");
    } finally {
      logs.restore();
    }
  });

  it("reports progress: none read before the first project, then one more after each, the failing one included", async () => {
    const forge = fakeFetch([
      ...scanRoutes("example-org/alpha-app", { state: { json: createStateFixture() }, issues: { json: [] }, ...NO_FACTS }),
      ...scanRoutes("example-org/beta-app", { state: { status: 503, json: { message: "down" } }, issues: { status: 503, json: {} }, ...NO_FACTS }),
      ...scanRoutes("example-org/gamma-app", { state: { json: createStateFixture() }, issues: { json: [] }, ...NO_FACTS }),
    ]);
    const client = createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch });
    const reported: [number, number][] = [];

    await scanProjects({
      db: context.db,
      client,
      clock: context.clock,
      onProgress: (done, total) => {
        reported.push([done, total]);
        return Promise.resolve();
      },
    });

    expect(reported).toEqual([
      [0, 3],
      [1, 3],
      [2, 3],
      [3, 3],
    ]);
  });

  it("marks missing, too old and invalid states, keeping the last good one", async () => {
    const first = fakeFetch([
      ...scanRoutes("example-org/alpha-app", { state: { json: createStateFixture() }, issues: { json: [] }, ...NO_FACTS }),
      ...scanRoutes("example-org/beta-app", { state: { status: 404, json: { message: "Not Found" } }, issues: { json: [] }, ...NO_FACTS }),
      ...scanRoutes("example-org/gamma-app", { state: { json: { ...createStateFixture(), schema_version: 1 } }, issues: { json: [] }, ...NO_FACTS }),
    ]);
    await scanProjects({ db: context.db, client: createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: first.fetch }), clock: context.clock });

    context.clock.advance(30 * 60_000);
    const second = fakeFetch([
      ...scanRoutes("example-org/alpha-app", { state: { json: { schema_version: 2 } }, issues: { status: 503, json: {} }, ...NO_FACTS }),
      ...scanRoutes("example-org/beta-app", { state: { status: 404, json: { message: "Not Found" } }, issues: { json: [] }, ...NO_FACTS }),
      ...scanRoutes("example-org/gamma-app", { state: { json: { ...createStateFixture(), schema_version: 1 } }, issues: { json: [] }, ...NO_FACTS }),
    ]);
    await scanProjects({ db: context.db, client: createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: second.fetch }), clock: context.clock });

    const reads = await readsByKey(context);
    expect(reads["example-org/alpha-app"]).toMatchObject({ status: "state_invalid", issuesStatus: "unavailable", lastGoodAt: TEST_START });
    expect(reads["example-org/alpha-app"]?.state).toMatchObject({ project: "alpha-app" });
    expect(reads["example-org/beta-app"]).toMatchObject({ status: "no_state" });
    expect(reads["example-org/gamma-app"]).toMatchObject({ status: "state_too_old", state: null });
  });

  it("stores what exactly failed: the contract mismatches, the forge's status and kind; a later good read clears it", async () => {
    const first = fakeFetch([
      ...scanRoutes("example-org/alpha-app", { state: { json: { ...createStateFixture(), mode: "sometimes", owner_queue: null } }, issues: { json: [] }, ...NO_FACTS }),
      ...scanRoutes("example-org/beta-app", { state: { status: 403, json: { message: "Resource not accessible by integration" } }, issues: { json: [] }, ...NO_FACTS }),
      ...scanRoutes("example-org/gamma-app", { state: { status: 503, json: { message: "down" } }, issues: { json: [] }, ...NO_FACTS }),
    ]);
    await scanProjects({ db: context.db, client: createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: first.fetch }), clock: context.clock });

    const failed = await readsByKey(context);
    expect(failed["example-org/alpha-app"]).toMatchObject({
      status: "state_invalid",
      failureDetail: {
        kind: "contract",
        mismatches: ['mode: Invalid option: expected one of "manual"|"autonomous"', "owner_queue: Invalid input: expected array, received null"],
      },
    });
    expect(failed["example-org/beta-app"]).toMatchObject({ status: "not_readable", failureDetail: { kind: "forge", status: 403, code: "refused" } });
    expect(failed["example-org/gamma-app"]).toMatchObject({ status: "unavailable", failureDetail: { kind: "forge", status: null, code: "unavailable" } });

    context.clock.advance(30 * 60_000);
    const second = fakeFetch([
      ...scanRoutes("example-org/alpha-app", { state: { json: createStateFixture() }, issues: { json: [] }, ...NO_FACTS }),
      ...scanRoutes("example-org/beta-app", { state: { status: 404, json: { message: "Not Found" } }, issues: { json: [] }, ...NO_FACTS }),
      ...scanRoutes("example-org/gamma-app", { state: { json: { ...createStateFixture(), schema_version: 1 } }, issues: { json: [] }, ...NO_FACTS }),
    ]);
    await scanProjects({ db: context.db, client: createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: second.fetch }), clock: context.clock });

    const cleared = await readsByKey(context);
    expect(Object.values(cleared).map((read) => [read.key, read.status, read.failureDetail])).toEqual([
      ["example-org/alpha-app", "ok", null],
      ["example-org/beta-app", "no_state", null],
      ["example-org/gamma-app", "state_too_old", null],
    ]);
  });

  it("stores the latest release and the last CI and quality-review runs, keeping them when a later read fails", async () => {
    const runs = {
      json: {
        total_count: 3,
        workflow_runs: [
          { name: "quality-review", path: ".github/workflows/quality-review.yml", status: "completed", conclusion: "success", html_url: "https://forge.example.test/qr", created_at: "2026-11-01T08:00:00Z", updated_at: "2026-11-01T08:30:00Z" },
          { name: "ci", path: ".github/workflows/ci.yml", status: "completed", conclusion: "failure", html_url: "https://forge.example.test/ci", created_at: "2026-11-01T09:00:00Z", updated_at: "2026-11-01T09:05:00Z" },
          { name: "ci-usage", path: ".github/workflows/ci-usage.yml", status: "completed", conclusion: "success", html_url: "https://forge.example.test/usage", created_at: "2026-11-01T10:00:00Z", updated_at: "2026-11-01T10:01:00Z" },
        ],
      },
    };
    const first = fakeFetch([
      ...scanRoutes("example-org/alpha-app", {
        state: { json: createStateFixture() },
        issues: { json: [] },
        release: { json: { tag_name: "v0.4.1", published_at: "2026-11-03T12:00:00Z" } },
        runs,
        doctor: NO_DOCTOR,
      }),
      ...scanRoutes("example-org/beta-app", { state: { json: createStateFixture() }, issues: { json: [] }, ...NO_FACTS }),
      ...scanRoutes("example-org/gamma-app", {
        state: { json: createStateFixture() },
        issues: { json: [] },
        release: NO_RELEASE,
        runs: { status: 403, json: { message: "Resource not accessible" }, headers: { "x-accepted-github-permissions": "actions=read" } },
        doctor: NO_DOCTOR,
      }),
    ]);
    await scanProjects({ db: context.db, client: createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: first.fetch }), clock: context.clock });
    first.expectAllUsed();

    const stored = await findForgeFacts(context.db);
    const byKey = Object.fromEntries((stored.ok ? stored.value : []).map((facts) => [facts.key, facts]));
    expect(byKey["example-org/alpha-app"]).toMatchObject({
      release: { version: "v0.4.1", date: "2026-11-03" },
      releaseStatus: "ok",
      ciRun: { result: "failed", url: "https://forge.example.test/ci", at: "2026-11-01T09:05:00Z" },
      qualityReviewRun: { result: "passed", url: "https://forge.example.test/qr", at: "2026-11-01T08:30:00Z" },
      runsStatus: "ok",
      readAt: TEST_START,
    });
    expect(byKey["example-org/beta-app"]).toMatchObject({ release: null, ciRun: null, qualityReviewRun: null, runsStatus: "ok" });
    expect(byKey["example-org/gamma-app"]).toMatchObject({ runsStatus: "not_readable", ciRun: null });

    context.clock.advance(30 * 60_000);
    const second = fakeFetch([
      ...scanRoutes("example-org/alpha-app", {
        state: { json: createStateFixture() },
        issues: { json: [] },
        release: { status: 503, json: {} },
        runs: { status: 503, json: {} },
        doctor: { status: 503, json: {} },
      }),
      ...scanRoutes("example-org/beta-app", { state: { json: createStateFixture() }, issues: { json: [] }, ...NO_FACTS }),
      ...scanRoutes("example-org/gamma-app", { state: { json: createStateFixture() }, issues: { json: [] }, ...NO_FACTS }),
    ]);
    await scanProjects({ db: context.db, client: createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: second.fetch }), clock: context.clock });

    const kept = await findForgeFacts(context.db);
    const alpha = (kept.ok ? kept.value : []).find((facts) => facts.key === "example-org/alpha-app");
    expect(alpha).toMatchObject({
      release: { version: "v0.4.1" },
      releaseStatus: "unavailable",
      ciRun: { result: "failed" },
      runsStatus: "unavailable",
    });
  });

  it("stores the doctor result from the check run, or from the head's jobs when the checks API is refused", async () => {
    const failingRun = {
      id: 55,
      name: "context-doctor",
      status: "completed",
      conclusion: "failure",
      html_url: "https://forge.example.test/doctor/55",
      started_at: "2026-11-01T09:00:00Z",
      output: { annotations_count: 3 },
    };
    const headRuns = {
      json: {
        total_count: 1,
        workflow_runs: [
          { id: 900, head_sha: "beef01", name: "ci", path: ".github/workflows/ci.yml", status: "in_progress", conclusion: null, html_url: "https://forge.example.test/ci/900", created_at: "2026-11-01T09:00:00Z", updated_at: "2026-11-01T09:01:00Z" },
        ],
      },
    };
    const forge = fakeFetch([
      ...scanRoutes("example-org/alpha-app", {
        state: { json: createStateFixture() },
        issues: { json: [] },
        release: NO_RELEASE,
        runs: NO_RUNS,
        merges: NO_MERGES,
        doctor: { json: { total_count: 1, check_runs: [failingRun] } },
      }),
      {
        method: "GET",
        url: `${TEST_FORGE_API}/repos/example-org/alpha-app/check-runs/55/annotations?per_page=100`,
        json: [{ title: "context-doctor failure codes", message: "archive.unstamped (1), roadmap.stale (2)" }],
      },
      ...scanRoutes("example-org/beta-app", {
        state: { json: createStateFixture() },
        issues: { json: [] },
        release: NO_RELEASE,
        runs: headRuns,
        merges: NO_MERGES,
        doctor: { status: 403, json: { message: "Resource not accessible by personal access token" } },
      }),
      {
        method: "GET",
        url: `${TEST_FORGE_API}/repos/example-org/beta-app/actions/runs/900/jobs?filter=latest&per_page=100`,
        json: { total_count: 1, jobs: [{ id: 901, name: "context-doctor", status: "in_progress", conclusion: null, html_url: "https://forge.example.test/job/901", started_at: "2026-11-01T09:00:30Z" }] },
      },
      ...scanRoutes("example-org/gamma-app", { state: { json: createStateFixture() }, issues: { json: [] }, ...NO_FACTS }),
    ]);
    await scanProjects({ db: context.db, client: createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch }), clock: context.clock });
    forge.expectAllUsed();

    const stored = await findForgeFacts(context.db);
    const byKey = Object.fromEntries((stored.ok ? stored.value : []).map((facts) => [facts.key, facts]));
    expect(byKey["example-org/alpha-app"]).toMatchObject({
      doctorStatus: "ok",
      doctor: {
        kind: "failing",
        url: "https://forge.example.test/doctor/55",
        codes: [
          { code: "archive.unstamped", count: 1 },
          { code: "roadmap.stale", count: 2 },
        ],
      },
    });
    expect(byKey["example-org/beta-app"]).toMatchObject({ doctorStatus: "ok", doctor: { kind: "pending", url: "https://forge.example.test/job/901" } });
    expect(byKey["example-org/gamma-app"]).toMatchObject({ doctorStatus: "ok", doctor: { kind: "missing" } });
  });

  it("stores the last merged pull request's CI when the main branch has none, and keeps the main branch's otherwise", async () => {
    const mainRuns = {
      json: {
        total_count: 1,
        workflow_runs: [
          { name: "ci", path: ".github/workflows/ci.yml", status: "completed", conclusion: "success", html_url: "https://forge.example.test/main-ci", created_at: "2026-11-01T09:00:00Z", updated_at: "2026-11-01T09:05:00Z" },
        ],
      },
    };
    const merged = (repository: string, sha: string) => ({
      json: [
        { number: 12, title: "Add search", html_url: `https://forge.example.test/${repository}/pull/12`, merged_at: "2026-11-02T10:00:00Z", head: { sha } },
        { number: 11, title: "Closed unmerged", html_url: `https://forge.example.test/${repository}/pull/11`, merged_at: null, head: { sha: "dead11" } },
      ],
    });
    const forge = fakeFetch([
      ...scanRoutes("example-org/alpha-app", {
        state: { json: createStateFixture() },
        issues: { json: [] },
        release: NO_RELEASE,
        runs: NO_RUNS,
        doctor: NO_DOCTOR,
        merges: merged("alpha-app", "feed12"),
        headRuns: {
          sha: "feed12",
          json: {
            total_count: 3,
            workflow_runs: [
              { name: "checks", path: ".github/workflows/checks.yml", status: "completed", conclusion: "failure", html_url: "https://forge.example.test/pr-checks", created_at: "2026-11-02T09:00:00Z", updated_at: "2026-11-02T09:10:00Z" },
              { name: "tests", path: ".github/workflows/tests.yml", status: "completed", conclusion: "success", html_url: "https://forge.example.test/pr-tests", created_at: "2026-11-02T09:00:00Z", updated_at: "2026-11-02T09:20:00Z" },
              { name: "quality-review", path: ".github/workflows/quality-review.yml", status: "completed", conclusion: "success", html_url: "https://forge.example.test/pr-qr", created_at: "2026-11-02T09:00:00Z", updated_at: "2026-11-02T09:30:00Z" },
            ],
          },
        },
      }),
      ...scanRoutes("example-org/beta-app", { state: { json: createStateFixture() }, issues: { json: [] }, release: NO_RELEASE, runs: mainRuns, doctor: NO_DOCTOR }),
      ...scanRoutes("example-org/gamma-app", {
        state: { json: createStateFixture() },
        issues: { json: [] },
        release: NO_RELEASE,
        runs: NO_RUNS,
        doctor: NO_DOCTOR,
        merges: merged("gamma-app", "feed13"),
        headRuns: { sha: "feed13", json: { total_count: 0, workflow_runs: [] } },
      }),
    ]);
    await scanProjects({ db: context.db, client: createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch }), clock: context.clock });
    forge.expectAllUsed();

    const stored = await findForgeFacts(context.db);
    const byKey = Object.fromEntries((stored.ok ? stored.value : []).map((facts) => [facts.key, facts]));
    expect(byKey["example-org/alpha-app"]?.ciRun).toEqual({
      result: "failed",
      url: "https://forge.example.test/pr-checks",
      at: "2026-11-02T09:20:00Z",
      pullRequest: { number: 12, url: "https://forge.example.test/alpha-app/pull/12" },
    });
    expect(byKey["example-org/beta-app"]?.ciRun).toEqual({ result: "passed", url: "https://forge.example.test/main-ci", at: "2026-11-01T09:05:00Z", pullRequest: null });
    expect(byKey["example-org/gamma-app"]).toMatchObject({ ciRun: null, runsStatus: "ok" });
  });

  it("reads the main branch's own push checks when it has no ci.yml, and leaves out runs that never started (#326)", async () => {
    const run = (fields: Record<string, unknown>) => ({ status: "completed", created_at: "2026-11-02T09:00:00Z", updated_at: "2026-11-02T09:10:00Z", ...fields });
    const merged = (repository: string, sha: string) => ({
      json: [{ number: 12, title: "Report", html_url: `https://forge.example.test/${repository}/pull/12`, merged_at: "2026-11-02T10:00:00Z", head: { sha } }],
    });
    const noJobs = (repository: string, id: number) => ({
      method: "GET",
      url: `${TEST_FORGE_API}/repos/example-org/${repository}/actions/runs/${String(id)}/jobs?filter=latest&per_page=100`,
      json: { total_count: 0, jobs: [] },
    });
    const forge = fakeFetch([
      // alpha: no ci.yml; the push checks of the newest commit decide; a scheduled report does not count.
      ...scanRoutes("example-org/alpha-app", {
        state: { json: createStateFixture() },
        issues: { json: [] },
        release: NO_RELEASE,
        doctor: NO_DOCTOR,
        runs: {
          json: {
            total_count: 3,
            workflow_runs: [
              run({ id: 3, head_sha: "c0ffee", event: "schedule", name: "ci-usage", path: ".github/workflows/ci-usage.yml", conclusion: "failure", html_url: "https://forge.example.test/usage", created_at: "2026-11-03T09:00:00Z" }),
              run({ id: 2, head_sha: "beef02", event: "push", name: "context-doctor", path: ".github/workflows/context-doctor.yml", conclusion: "success", html_url: "https://forge.example.test/doctor-push" }),
              run({ id: 1, head_sha: "beef01", event: "push", name: "context-doctor", path: ".github/workflows/context-doctor.yml", conclusion: "failure", html_url: "https://forge.example.test/doctor-old", created_at: "2026-11-01T09:00:00Z" }),
            ],
          },
        },
      }),
      // beta: no main CI; the merged pull request's only failed run has zero jobs (never started), the rest passed.
      ...scanRoutes("example-org/beta-app", {
        state: { json: createStateFixture() },
        issues: { json: [] },
        release: NO_RELEASE,
        runs: NO_RUNS,
        doctor: NO_DOCTOR,
        merges: merged("beta-app", "feed12"),
        headRuns: {
          sha: "feed12",
          json: {
            total_count: 2,
            workflow_runs: [
              run({ id: 41, event: "pull_request", name: "context-doctor", path: ".github/workflows/context-doctor.yml", conclusion: "failure", html_url: "https://forge.example.test/never-started" }),
              run({ id: 42, event: "pull_request", name: "tests", path: ".github/workflows/tests.yml", conclusion: "success", html_url: "https://forge.example.test/pr-tests", updated_at: "2026-11-02T09:05:00Z" }),
            ],
          },
        },
      }),
      noJobs("beta-app", 41),
      // gamma: the main branch's only push check never started: no CI result, never red.
      ...scanRoutes("example-org/gamma-app", {
        state: { json: createStateFixture() },
        issues: { json: [] },
        release: NO_RELEASE,
        doctor: NO_DOCTOR,
        runs: {
          json: {
            total_count: 1,
            workflow_runs: [run({ id: 51, head_sha: "beef51", event: "push", name: "tests", path: ".github/workflows/tests.yml", conclusion: "startup_failure", html_url: "https://forge.example.test/main-never-started" })],
          },
        },
      }),
      noJobs("gamma-app", 51),
    ]);
    await scanProjects({ db: context.db, client: createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch }), clock: context.clock });
    forge.expectAllUsed();

    const stored = await findForgeFacts(context.db);
    const byKey = Object.fromEntries((stored.ok ? stored.value : []).map((facts) => [facts.key, facts]));
    expect(byKey["example-org/alpha-app"]?.ciRun).toEqual({ result: "passed", url: "https://forge.example.test/doctor-push", at: "2026-11-02T09:10:00Z", pullRequest: null });
    expect(byKey["example-org/beta-app"]?.ciRun).toEqual({
      result: "passed",
      url: "https://forge.example.test/pr-tests",
      at: "2026-11-02T09:05:00Z",
      pullRequest: { number: 12, url: "https://forge.example.test/beta-app/pull/12" },
    });
    expect(byKey["example-org/gamma-app"]).toMatchObject({ ciRun: null, runsStatus: "ok" });
  });

  it("keeps a red pull request CI whose failed run had jobs (#326)", async () => {
    const forge = fakeFetch([
      ...scanRoutes("example-org/alpha-app", {
        state: { json: createStateFixture() },
        issues: { json: [] },
        release: NO_RELEASE,
        runs: NO_RUNS,
        doctor: NO_DOCTOR,
        merges: { json: [{ number: 12, title: "Fix", html_url: "https://forge.example.test/alpha-app/pull/12", merged_at: "2026-11-02T10:00:00Z", head: { sha: "feed12" } }] },
        headRuns: {
          sha: "feed12",
          json: {
            total_count: 1,
            workflow_runs: [
              { id: 61, status: "completed", conclusion: "failure", event: "pull_request", name: "tests", path: ".github/workflows/tests.yml", html_url: "https://forge.example.test/red", created_at: "2026-11-02T09:00:00Z", updated_at: "2026-11-02T09:10:00Z" },
            ],
          },
        },
      }),
      {
        method: "GET",
        url: `${TEST_FORGE_API}/repos/example-org/alpha-app/actions/runs/61/jobs?filter=latest&per_page=100`,
        json: { total_count: 1, jobs: [{ id: 610, name: "test", status: "completed", conclusion: "failure" }] },
      },
      ...scanRoutes("example-org/beta-app", { ...NO_FACTS, state: { json: createStateFixture() }, issues: { json: [] } }),
      ...scanRoutes("example-org/gamma-app", { ...NO_FACTS, state: { json: createStateFixture() }, issues: { json: [] } }),
    ]);
    await scanProjects({ db: context.db, client: createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch }), clock: context.clock });
    forge.expectAllUsed();

    const stored = await findForgeFacts(context.db);
    const alpha = (stored.ok ? stored.value : []).find((facts) => facts.key === "example-org/alpha-app");
    expect(alpha?.ciRun).toMatchObject({ result: "failed", url: "https://forge.example.test/red" });
  });

  it("stops at a rate-limited read of the last merged pull request", async () => {
    const forge = fakeFetch([
      ...scanRoutes("example-org/alpha-app", {
        state: { json: createStateFixture() },
        issues: { json: [] },
        release: NO_RELEASE,
        runs: NO_RUNS,
        doctor: NO_DOCTOR,
        merges: { status: 429, json: { message: "slow down" }, headers: { "retry-after": "60" } },
      }),
    ]);
    const client = createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch });
    expect(await scanProjects({ db: context.db, client, clock: context.clock })).toEqual({
      ok: true,
      value: { kind: "retry_later", seconds: 60, summary: { read: 0, failed: 0 } },
    });
    expect(await findForgeFacts(context.db)).toEqual({ ok: true, value: [] });
  });

  it("stops at a rate-limited read of the cockpit issues and records nothing for that project", async () => {
    const forge = fakeFetch([
      ...scanRoutes("example-org/alpha-app", { state: { json: createStateFixture() }, issues: { status: 429, json: { message: "slow down" }, headers: { "retry-after": "45" } } }),
    ]);
    const client = createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch });
    expect(await scanProjects({ db: context.db, client, clock: context.clock })).toEqual({
      ok: true,
      value: { kind: "retry_later", seconds: 45, summary: { read: 0, failed: 0 } },
    });
    expect(await findReads(context.db)).toEqual({ ok: true, value: [] });
  });

  it("stops at a rate-limited forge-facts read and records nothing for that project", async () => {
    const forge = fakeFetch([
      ...scanRoutes("example-org/alpha-app", {
        state: { json: createStateFixture() },
        issues: { json: [] },
        release: { status: 429, json: { message: "slow down" }, headers: { "retry-after": "90" } },
      }),
    ]);
    const client = createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch });
    expect(await scanProjects({ db: context.db, client, clock: context.clock })).toEqual({
      ok: true,
      value: { kind: "retry_later", seconds: 90, summary: { read: 0, failed: 0 } },
    });
    expect(await findReads(context.db)).toEqual({ ok: true, value: [] });
    expect(await findForgeFacts(context.db)).toEqual({ ok: true, value: [] });
  });

  it("stops and asks to run again when the forge's budget runs low", async () => {
    const resetAt = Math.floor(TEST_START.getTime() / 1000) + 600;
    const forge = fakeFetch([
      ...scanRoutes("example-org/alpha-app", {
        state: { json: createStateFixture(), headers: { "x-ratelimit-remaining": "40", "x-ratelimit-reset": String(resetAt) } },
        issues: { json: [], headers: { "x-ratelimit-remaining": "39", "x-ratelimit-reset": String(resetAt) } },
        ...NO_FACTS,
      }),
    ]);
    const client = createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch });
    expect(await scanProjects({ db: context.db, client, clock: context.clock })).toEqual({
      ok: true,
      value: { kind: "retry_later", seconds: 600, summary: { read: 1, failed: 0 } },
    });
  });

  it("waits for the forge's Retry-After on a rate-limited answer", async () => {
    const forge = fakeFetch([
      ...scanRoutes("example-org/alpha-app", { state: { status: 429, json: { message: "slow down" }, headers: { "retry-after": "120" } } }),
    ]);
    const client = createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch });
    expect(await scanProjects({ db: context.db, client, clock: context.clock })).toEqual({
      ok: true,
      value: { kind: "retry_later", seconds: 120, summary: { read: 0, failed: 0 } },
    });
    expect(await findReads(context.db)).toEqual({ ok: true, value: [] });
  });

  it("runs the adapters it is given after the forge facts and stores each result", async () => {
    const answers: Record<string, AdapterRead<unknown>> = {
      "alpha-app": { status: "value", value: { kind: "unhealthy", firing: ["Alpha app silent"] } },
      "beta-app": { status: "absent" },
      "gamma-app": { status: "unknown", reason: "backend_unavailable" },
    };
    const asked: string[] = [];
    const adapter: ProjectAdapter = {
      id: "observability",
      read: ({ project }) => {
        asked.push(`${project.owner}/${project.name}@${project.branch}`);
        return Promise.resolve(answers[project.name] ?? { status: "absent" });
      },
    };
    const forge = fakeFetch(
      ["alpha-app", "beta-app", "gamma-app"].flatMap((name) =>
        scanRoutes(`example-org/${name}`, { state: { json: createStateFixture({ project: name }) }, issues: { json: [] }, ...NO_FACTS }),
      ),
    );
    const client = createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch });

    await scanProjects({ db: context.db, client, clock: context.clock, adapters: [adapter] });

    expect(asked).toEqual(["example-org/alpha-app@main", "example-org/beta-app@main", "example-org/gamma-app@main"]);
    const reads = await findAdapterReads(context.db);
    expect(reads.ok && [...reads.value].sort((left, right) => left.key.localeCompare(right.key))).toEqual([
      { key: "example-org/alpha-app", adapter: "observability", status: "value", value: { kind: "unhealthy", firing: ["Alpha app silent"] }, readAt: TEST_START },
      { key: "example-org/beta-app", adapter: "observability", status: "absent", readAt: TEST_START },
      { key: "example-org/gamma-app", adapter: "observability", status: "unknown", reason: "backend_unavailable", readAt: TEST_START },
    ]);
  });

  it("gives each adapter the project's health folder setting, read at this scan (GH-2)", async () => {
    const asked: Record<string, unknown> = {};
    const adapter: ProjectAdapter = {
      id: "observability",
      read: ({ project }) => {
        asked[project.name] = project.healthFolder;
        return Promise.resolve({ status: "absent" });
      },
    };
    const set = await setRepositoryHealthFolder(context.db, "example-org/alpha-app", { folderUid: "alpha-folder", isOff: false });
    const off = await setRepositoryHealthFolder(context.db, "example-org/beta-app", { folderUid: null, isOff: true });
    expect(set.ok && off.ok).toBe(true);
    const forge = fakeFetch(
      ["alpha-app", "beta-app", "gamma-app"].flatMap((name) =>
        scanRoutes(`example-org/${name}`, { state: { json: createStateFixture({ project: name }) }, issues: { json: [] }, ...NO_FACTS }),
      ),
    );
    const client = createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch });

    await scanProjects({ db: context.db, client, clock: context.clock, adapters: [adapter] });

    expect(asked).toEqual({
      "alpha-app": { folderUid: "alpha-folder", isOff: false },
      "beta-app": { folderUid: null, isOff: true },
      "gamma-app": { folderUid: null, isOff: false },
    });
  });

  it("stops at an adapter's forge rate limit and records nothing for that project", async () => {
    const adapter: ProjectAdapter = { id: "observability", read: () => Promise.resolve({ status: "rate_limited", retryAfterSeconds: 45 }) };
    const forge = fakeFetch(scanRoutes("example-org/alpha-app", { state: { json: createStateFixture() }, issues: { json: [] }, ...NO_FACTS }));
    const client = createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch });
    expect(await scanProjects({ db: context.db, client, clock: context.clock, adapters: [adapter] })).toEqual({
      ok: true,
      value: { kind: "retry_later", seconds: 45, summary: { read: 0, failed: 0 } },
    });
    expect(await findReads(context.db)).toEqual({ ok: true, value: [] });
    expect(await findAdapterReads(context.db)).toEqual({ ok: true, value: [] });
  });
  it("reads the run each open workflow dispatch started in a project, and keeps its state on the send (WD-3)", async () => {
    const broadcastId = "4e8a6f5b-7a9d-4ebf-8b3c-5d6e7f8091a2";
    await saveBroadcast(context.db, {
      id: broadcastId,
      title: "Weekly quality review",
      kind: "workflow",
      workflow: { path: ".github/workflows/quality.yml", inputs: {} },
      sentBy: "user-1",
      sentByName: null,
      origin: "panel",
      originClient: null,
      createdAt: TEST_START,
    });
    const claim = await claimSend(context.db, { broadcastId, repositoryKey: "example-org/alpha-app", fullName: "example-org/alpha-app", at: TEST_START });
    if (!claim.ok || claim.value.kind !== "claimed") throw new Error("the send was not claimed");
    await markSendDispatched(context.db, claim.value.id, { ref: "main", runId: 900, runUrl: null, at: TEST_START });
    const runUrl = "https://forge.example.test/example-org/alpha-app/actions/runs/900";
    const forge = fakeFetch([
      ...scanRoutes("example-org/alpha-app", { state: { json: createStateFixture() }, issues: { json: [] }, ...NO_FACTS }),
      ...scanRoutes("example-org/beta-app", { state: { json: createStateFixture({ project: "beta-app" }) }, issues: { json: [] }, ...NO_FACTS }),
      ...scanRoutes("example-org/gamma-app", { state: { json: createStateFixture({ project: "gamma-app" }) }, issues: { json: [] }, ...NO_FACTS }),
      {
        method: "GET",
        url: `${TEST_FORGE_API}/repos/example-org/alpha-app/actions/runs/900`,
        json: { id: 900, name: "Quality review", path: ".github/workflows/quality.yml", event: "workflow_dispatch", status: "completed", conclusion: "failure", html_url: runUrl, created_at: "2026-11-02T09:00:05Z", updated_at: "2026-11-02T09:05:00Z" },
      },
    ]);
    const client = createForgeClient({ token: "test-token", baseUrl: TEST_FORGE_API, fetch: forge.fetch });

    expect(await scanProjects({ db: context.db, client, clock: context.clock })).toMatchObject({ ok: true, value: { kind: "done" } });

    const sends = await findSends(context.db, broadcastId);
    expect(sends.ok && sends.value).toMatchObject([{ runId: 900, runUrl, runStatus: "completed", runConclusion: "failure" }]);
    expect(forge.calls.filter((call) => call.url.includes("/actions/runs/900"))).toHaveLength(1);
  });
});
