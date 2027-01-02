// One CI usage pass against a scripted forge: what it reads, what it counts once and what it signals.
import { fakeFetch, type FakeFetchRoute } from "@softure-ai/testing";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { confirmThresholds, findThresholdNotice } from "../../modules/ci-usage/budget.ts";
import { insertRepository, findRepositories } from "../../modules/projects/queries.ts";
import { createForgeClient } from "../../src/forge/client.ts";
import { measureCiUsage, readCiUsage, type MeasureCiUsageOptions } from "../../src/ci-usage/measure-ci-usage.ts";
import { TEST_FORGE_API } from "../support/fake-forge-routes.ts";
import { createTestContext, type TestContext } from "../support/test-context.ts";

const NOW = new Date("2026-11-11T00:00:00Z");
const SETTINGS = { budgetUsd: 50, githubIncludedUsd: 12 };
const ALPHA = "example-org/alpha-app";
const RUNS = /\/actions\/runs\?/;
const DAY_MS = 24 * 60 * 60_000;

interface JobInput {
  readonly id: number;
  readonly name?: string;
  readonly startedAt?: string;
  readonly minutes?: number;
  readonly runnerName?: string | null;
}

function job(runId: number, { id, name = `job-${String(id)}`, startedAt = "2026-11-10T10:00:00Z", minutes = 1, runnerName = `runner-${String(id)}` }: JobInput) {
  return {
    id,
    run_id: runId,
    name,
    workflow_name: "ci",
    started_at: startedAt,
    completed_at: new Date(Date.parse(startedAt) + minutes * 60_000).toISOString(),
    labels: ["ubicloud-standard-2"],
    runner_group_name: null,
    runner_name: runnerName,
  };
}

const run = (id: number, updatedAt = "2026-11-10T11:00:00Z", status = "completed") => ({ id, name: "ci", path: ".github/workflows/ci.yml", status, updated_at: updatedAt });
const runsRoute = (runs: unknown[], extra: Partial<FakeFetchRoute> = {}): FakeFetchRoute => ({ method: "GET", url: RUNS, json: { total_count: runs.length, workflow_runs: runs }, ...extra }) as FakeFetchRoute;
const jobsRoute = (runId: number, jobs: unknown[]): FakeFetchRoute => ({ method: "GET", url: new RegExp(`/actions/runs/${String(runId)}/jobs\\?`), json: { total_count: jobs.length, jobs } });
const repositoryRoute = (fullName = ALPHA): FakeFetchRoute => ({ method: "GET", url: `${TEST_FORGE_API}/repos/${fullName}`, json: { full_name: fullName, default_branch: "main", private: true } });

describe("a CI usage pass", () => {
  let context: TestContext;

  beforeEach(async () => {
    context = await createTestContext(NOW);
    await watch(ALPHA);
  });

  afterEach(async () => {
    await context.database.close();
  });

  async function watch(fullName: string) {
    await insertRepository(context.db, { key: fullName, fullName, defaultBranch: "main", hasState: true, missingPermissions: [], checkedAt: NOW });
  }

  async function pass(routes: FakeFetchRoute[], overrides: Partial<MeasureCiUsageOptions> = {}) {
    const forge = fakeFetch(routes);
    const client = createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch });
    const result = await measureCiUsage({ db: context.db, clock: context.clock, client, settings: SETTINGS, ubicloud: null, ...overrides });
    expect(result.ok).toBe(true);
    return forge.calls.map((call) => decodeURIComponent(call.url.replace(TEST_FORGE_API, "")));
  }

  async function read() {
    const usage = await readCiUsage({ db: context.db, settings: SETTINGS, now: context.clock.now() });
    if (!usage.ok) throw new Error(`reading the usage failed: ${usage.error}`);
    return usage.value;
  }

  it("counts a job once when a rerun of the failed jobs lists it again, and the rerun job as a new one", async () => {
    const gates = { name: "gates", startedAt: "2026-11-10T10:00:00Z", minutes: 3, runnerName: "runner-a" };
    await pass([
      repositoryRoute(),
      runsRoute([run(1)]),
      jobsRoute(1, [
        job(1, { id: 11, ...gates }),
        job(1, { id: 12, name: "e2e", minutes: 40 }),
        job(1, { id: 21, ...gates }),
        job(1, { id: 22, name: "e2e", startedAt: "2026-11-10T10:45:00Z", minutes: 10 }),
      ]),
    ]);

    expect((await read()).minutes).toBe(53);
  });

  it("leaves out jobs no runner took and runs still in progress", async () => {
    const calls = await pass([repositoryRoute(), runsRoute([run(1), run(2, "2026-11-10T11:00:00Z", "in_progress")]), jobsRoute(1, [job(1, { id: 1, minutes: 5, runnerName: null }), job(1, { id: 2, minutes: 2 })])]);

    expect((await read()).minutes).toBe(2);
    expect(calls.filter((url) => url.includes("/runs/2/"))).toEqual([]);
  });

  it("reads a run once, then only the last two days, and the whole window again after a day", async () => {
    const first = await pass([repositoryRoute(), runsRoute([run(1)]), jobsRoute(1, [job(1, { id: 1 })])]);
    expect(first[1]).toContain("created=2026-10-11T00:00:00Z..2026-11-11T00:00:00Z");

    context.clock.advance(30 * 60_000);
    const second = await pass([runsRoute([run(1)])]);
    expect(second).toHaveLength(1);
    expect(second[0]).toContain("created=2026-11-09T00:30:00Z..2026-11-11T00:30:00Z");

    context.clock.advance(DAY_MS);
    const third = await pass([repositoryRoute(), runsRoute([run(1)])]);
    expect(third[1]).toContain("created=2026-10-12T00:30:00Z");
    expect((await read()).minutes).toBe(1);
  });

  it("counts the jobs of an old run rerun this month, without the ones that ran last month", async () => {
    await pass([
      repositoryRoute(),
      runsRoute([run(1, "2026-11-02T08:00:00Z"), run(2, "2026-10-31T23:59:59Z")]),
      jobsRoute(1, [job(1, { id: 1, startedAt: "2026-10-30T08:00:00Z", minutes: 30 }), job(1, { id: 2, startedAt: "2026-11-02T07:50:00Z", minutes: 7 })]),
    ]);

    expect((await read()).minutes).toBe(7);
  });

  it("replaces a run's jobs when the run changed since", async () => {
    await pass([repositoryRoute(), runsRoute([run(1)]), jobsRoute(1, [job(1, { id: 1, minutes: 4 })])]);
    await pass([runsRoute([run(1, "2026-11-10T12:00:00Z")]), jobsRoute(1, [job(1, { id: 1, minutes: 4 }), job(1, { id: 2, minutes: 6 })])]);

    expect((await read()).minutes).toBe(10);
  });

  it("halves a window with more runs than the forge lists", async () => {
    const calls = await pass([
      repositoryRoute(),
      { method: "GET", url: RUNS, json: { total_count: 1_001, workflow_runs: [run(1)] } },
      runsRoute([run(1)]),
      runsRoute([run(1), run(2)]),
      jobsRoute(1, [job(1, { id: 1 })]),
      jobsRoute(2, [job(2, { id: 2 })]),
    ]);

    expect(calls[2]).toContain("created=2026-10-11T00:00:00Z..2026-10-26T12:00:00Z");
    expect(calls[3]).toContain("created=2026-10-26T12:00:00Z..2026-11-11T00:00:00Z");
    expect(await read()).toMatchObject({ minutes: 2, incompleteProjects: [] });
  });

  it("keeps what it read of a project it could not read whole, says so, and reads the gap next time", async () => {
    await pass([repositoryRoute(), runsRoute([run(1), run(2)]), jobsRoute(1, [job(1, { id: 1 })]), { method: "GET", url: /runs\/2\/jobs/, status: 502, json: {}, repeat: true }]);
    expect(await read()).toMatchObject({ minutes: 1, incompleteProjects: [ALPHA] });

    const calls = await pass([repositoryRoute(), runsRoute([run(1), run(2)]), jobsRoute(2, [job(2, { id: 2 })])]);
    expect(calls.filter((url) => url.includes("/jobs"))).toHaveLength(1);
    expect(await read()).toMatchObject({ minutes: 2, incompleteProjects: [] });
  });

  it("goes on to the next project when one refuses, and names the refused one", async () => {
    await watch("example-org/beta-app");
    await pass([
      { method: "GET", url: `${TEST_FORGE_API}/repos/${ALPHA}`, status: 403, json: {} },
      repositoryRoute("example-org/beta-app"),
      runsRoute([run(1)]),
      jobsRoute(1, [job(1, { id: 1 })]),
    ]);

    const usage = await read();
    expect(usage.projects.map(({ project, coverage }) => [project, coverage])).toEqual([
      ["example-org/beta-app", "ok"],
      [ALPHA, "not_readable"],
    ]);
  });

  it("stops before the forge's request budget runs low, and starts with the project left out next time", async () => {
    await watch("example-org/beta-app");
    const low = { "x-ratelimit-remaining": "999", "x-ratelimit-reset": "1" };
    const calls = await pass([repositoryRoute(), runsRoute([], { headers: low })]);
    expect(calls.every((url) => url.includes(ALPHA))).toBe(true);

    const next = await pass([repositoryRoute("example-org/beta-app"), runsRoute([]), runsRoute([])]);
    expect(next[0]).toBe("/repos/example-org/beta-app");
  });

  it("signals each threshold once a month, and goes on past the budget", async () => {
    // 10,000 minutes are 12.13 USD; 42,000 are 58.93 USD.
    await pass([repositoryRoute(), runsRoute([run(1)]), jobsRoute(1, [job(1, { id: 1, minutes: 10_000, startedAt: "2026-11-02T00:00:00Z" })])]);
    expect(await findThresholdNotice(context.db)).toEqual({ ok: true, value: { month: "2026-11", thresholdUsd: 10, budgetUsd: 50 } });
    await confirmThresholds(context.db, { month: "2026-11", thresholdUsd: 10, confirmedAt: NOW });

    await pass([runsRoute([run(1)])]);
    expect(await findThresholdNotice(context.db)).toEqual({ ok: true, value: null });

    await pass([runsRoute([run(1), run(2)]), jobsRoute(2, [job(2, { id: 2, minutes: 32_000, startedAt: "2026-11-02T00:00:00Z" })])]);
    expect(await findThresholdNotice(context.db)).toEqual({ ok: true, value: { month: "2026-11", thresholdUsd: 50, budgetUsd: 50 } });
    const usage = await read();
    expect(usage.spentUsd).toBe(58.93);
    expect(usage.thresholds.every(({ crossedAt }) => crossedAt !== null)).toBe(true);
  });

  it("starts the next month at zero and keeps an unconfirmed notice of the last one", async () => {
    await pass([repositoryRoute(), runsRoute([run(1)]), jobsRoute(1, [job(1, { id: 1, minutes: 10_000, startedAt: "2026-11-02T00:00:00Z" })])]);

    context.clock.set(new Date("2026-12-01T00:10:00Z"));
    await pass([repositoryRoute(), runsRoute([run(1)])]);

    expect(await read()).toMatchObject({ month: "2026-12", minutes: 0, spentUsd: 0 });
    expect(await findThresholdNotice(context.db)).toMatchObject({ value: { month: "2026-11", thresholdUsd: 10 } });
  });

  describe("with access to Ubicloud's billing", () => {
    const ubicloud = { token: "ubi-token", projectId: "pj0000" };
    const invoice = (fields: object): FakeFetchRoute => ({
      method: "GET",
      url: "https://api.ubicloud.com/project/pj0000/billing/invoice/current",
      json: {
        begin_time: "2026-11-01T00:00:00Z",
        subtotal: 40,
        discount: 0,
        credit: 2,
        items: [
          { resource_type: "GitHubRunnerMinutes", cost: 20 },
          { resource_type: "VmVCpu", cost: 20 },
        ],
        ...fields,
      },
    });
    const quiet = () => [repositoryRoute(), runsRoute([run(1)]), jobsRoute(1, [job(1, { id: 1 })])];

    it("takes the runner lines of the invoice with their share of the credit", async () => {
      const billing = fakeFetch([invoice({})]);
      await pass(quiet(), { ubicloud, fetch: billing.fetch });
      // The month's own credit of 2.50 covers more than the invoice's share of 1.
      expect(await read()).toMatchObject({ spentUsd: 17.5, ubicloud: { source: "invoice", invoiceFailure: null } });
    });

    it.each([
      ["an invoice that still covers last month", invoice({ begin_time: "2026-10-01T00:00:00Z" }), "previous_month"],
      ["a refused token", { ...invoice({}), status: 403 }, "refused"],
    ])("estimates on %s", async (_case, route, reason) => {
      const billing = fakeFetch([route]);
      await pass(quiet(), { ubicloud, fetch: billing.fetch });
      expect(await read()).toMatchObject({ spentUsd: 0, ubicloud: { source: "estimate", invoiceFailure: reason } });
    });
  });

  it("forgets a project's usage when it is no longer watched", async () => {
    await pass([repositoryRoute(), runsRoute([run(1)]), jobsRoute(1, [job(1, { id: 1 })])]);
    const { deleteRepository } = await import("../../modules/projects/queries.ts");
    await deleteRepository(context.db, ALPHA);
    expect((await findRepositories(context.db)).ok).toBe(true);
    expect(await read()).toMatchObject({ minutes: 0, projects: [] });
  });
});
