// WD-3: the scan reads the run each workflow dispatch started: by its stored run id, else the earliest
// `workflow_dispatch` run of the same workflow after the dispatch; a finished run is not read again, and a run still
// not found 30 minutes after the dispatch is given up as missing.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { claimSend, findSends, markSendDispatched, saveBroadcast } from "../../modules/projects/broadcasts.ts";
import { insertRepository } from "../../modules/projects/queries.ts";
import { refreshDispatchRuns, toDispatchRunStatus, type RefreshOutcome } from "../../src/broadcast/refresh-dispatch-runs.ts";
import { createForgeClient } from "../../src/forge/client.ts";
import type { DispatchedRun } from "../../src/forge/runs.ts";
import { TEST_FORGE_API } from "../support/fake-forge-routes.ts";
import { createTestContext, TEST_START, type TestContext } from "../support/test-context.ts";

const PROJECT = "example-org/alpha-app";
const RUNS_BASE = `${TEST_FORGE_API}/repos/${PROJECT}/actions`;
const FIRST = "4e8a6f5b-7a9d-4ebf-8b3c-5d6e7f8091a2";
const SECOND = "5f9b7a6c-8bae-4fc0-9c4d-6e7f8091a2b3";
const QUALITY = ".github/workflows/quality.yml";

interface ForgeRun {
  readonly id: number;
  readonly path?: string;
  readonly event?: string;
  readonly status?: string;
  readonly conclusion?: string | null;
  readonly createdAt: Date;
}

function toAnswer(run: ForgeRun) {
  return {
    id: run.id,
    name: "Quality review",
    path: run.path ?? QUALITY,
    event: run.event ?? "workflow_dispatch",
    status: run.status ?? "queued",
    conclusion: run.conclusion ?? null,
    html_url: `https://forge.example.test/${PROJECT}/actions/runs/${String(run.id)}`,
    created_at: run.createdAt.toISOString(),
    updated_at: run.createdAt.toISOString(),
  };
}

describe("refreshDispatchRuns", () => {
  let context: TestContext;
  let runs: ForgeRun[];
  let requests: string[];
  let failWith: { status: number; headers?: Record<string, string> } | null;

  const fetchFake = (url: string | URL | Request): Promise<Response> => {
    const href = typeof url === "string" ? url : url instanceof URL ? url.href : url.url;
    requests.push(href.slice(TEST_FORGE_API.length));
    const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
      Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } }));
    if (failWith !== null) {
      return json({ message: "no" }, failWith.status, failWith.headers);
    }
    const byId = new RegExp(`^${RUNS_BASE.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}/runs/(\\d+)$`).exec(href);
    if (byId !== null) {
      const run = runs.find((candidate) => candidate.id === Number(byId[1]));
      return run === undefined ? json({ message: "Not Found" }, 404) : json(toAnswer(run));
    }
    if (href.startsWith(`${RUNS_BASE}/workflows/quality.yml/runs?`)) {
      return json({ total_count: runs.length, workflow_runs: [...runs].reverse().map(toAnswer) });
    }
    return json({ message: "Not Found" }, 404);
  };

  function refresh(): Promise<unknown> {
    const client = createForgeClient({ token: "test-token", baseUrl: TEST_FORGE_API, fetch: fetchFake });
    return refreshDispatchRuns({ db: context.db, client, clock: context.clock, repositoryKey: PROJECT, owner: "example-org", name: "alpha-app" });
  }

  async function dispatch(broadcastId: string, runId: number | null): Promise<Date> {
    const at = context.clock.now();
    const saved = await saveBroadcast(context.db, {
      id: broadcastId,
      title: "Weekly quality review",
      kind: "workflow",
      workflow: { path: QUALITY, inputs: {} },
      sentBy: "user-1",
      sentByName: null,
      origin: "panel",
      originClient: null,
      createdAt: at,
    });
    if (!saved.ok) throw new Error("the broadcast was not saved");
    const claim = await claimSend(context.db, { broadcastId, repositoryKey: PROJECT, fullName: PROJECT, at });
    if (!claim.ok || claim.value.kind !== "claimed") throw new Error("the send was not claimed");
    const runUrl = runId === null ? null : `https://forge.example.test/${PROJECT}/actions/runs/${String(runId)}`;
    await markSendDispatched(context.db, claim.value.id, { ref: "main", runId, runUrl, at });
    return at;
  }

  async function sendOf(broadcastId: string) {
    const sends = await findSends(context.db, broadcastId);
    if (!sends.ok || sends.value[0] === undefined) throw new Error("no send");
    return sends.value[0];
  }

  const after = (date: Date, ms: number) => new Date(date.getTime() + ms);

  beforeEach(async () => {
    context = await createTestContext();
    runs = [];
    requests = [];
    failWith = null;
    await insertRepository(context.db, { key: PROJECT, fullName: PROJECT, defaultBranch: "main", hasState: true, missingPermissions: [], checkedAt: TEST_START });
  });

  afterEach(async () => {
    await context.database.close();
  });

  it("reads a stored run id by itself, and records its state, link and conclusion", async () => {
    const at = await dispatch(FIRST, 900);
    runs = [{ id: 900, status: "in_progress", createdAt: after(at, 2_000) }];

    expect(await refresh()).toEqual({ ok: true, value: { kind: "done", read: 1 } satisfies RefreshOutcome });

    expect(requests).toEqual([`/repos/${PROJECT}/actions/runs/900`]);
    expect(await sendOf(FIRST)).toMatchObject({ runId: 900, runStatus: "running", runConclusion: null, runUrl: `https://forge.example.test/${PROJECT}/actions/runs/900` });
  });

  it("matches the earliest dispatch run of the same workflow after the dispatch, ignoring older runs, other events and other workflows", async () => {
    const at = await dispatch(FIRST, null);
    runs = [
      { id: 1, createdAt: after(at, -5 * 60_000) },
      { id: 2, event: "push", createdAt: after(at, 3_000) },
      { id: 3, path: ".github/workflows/deploy.yml", createdAt: after(at, 4_000) },
      { id: 4, status: "completed", conclusion: "failure", createdAt: after(at, 10_000) },
      { id: 5, createdAt: after(at, 60_000) },
    ];
    context.clock.advance(60_000);

    await refresh();

    expect(requests).toHaveLength(1);
    expect(requests[0]).toBe(
      `/repos/${PROJECT}/actions/workflows/quality.yml/runs?event=workflow_dispatch&branch=main&created=${encodeURIComponent(`>=${after(at, -60_000).toISOString().replace(".000Z", "Z")}`)}&per_page=100`,
    );
    expect(await sendOf(FIRST)).toMatchObject({ runId: 4, runStatus: "completed", runConclusion: "failure" });
  });

  it("takes a run created within the clock skew before the stored dispatch time", async () => {
    const at = await dispatch(FIRST, null);
    runs = [{ id: 7, createdAt: after(at, -30_000) }];

    await refresh();

    expect(await sendOf(FIRST)).toMatchObject({ runId: 7, runStatus: "queued" });
  });

  it("pairs two close dispatches of one workflow with their runs in dispatch order", async () => {
    const first = await dispatch(FIRST, null);
    context.clock.advance(10_000);
    await dispatch(SECOND, null);
    runs = [
      { id: 11, createdAt: after(first, 5_000) },
      { id: 12, createdAt: after(first, 15_000) },
    ];

    await refresh();

    expect(await sendOf(FIRST)).toMatchObject({ runId: 11 });
    expect(await sendOf(SECOND)).toMatchObject({ runId: 12 });
  });

  it("never gives one run to two dispatches: a run another send holds is skipped", async () => {
    const first = await dispatch(FIRST, 21);
    context.clock.advance(1_000);
    await dispatch(SECOND, null);
    runs = [
      { id: 21, status: "in_progress", createdAt: after(first, 2_000) },
      { id: 22, createdAt: after(first, 3_000) },
    ];

    await refresh();

    expect(await sendOf(SECOND)).toMatchObject({ runId: 22 });
  });

  it("does not read a completed run again", async () => {
    const at = await dispatch(FIRST, 900);
    runs = [{ id: 900, status: "completed", conclusion: "success", createdAt: after(at, 1_000) }];
    await refresh();
    expect(await sendOf(FIRST)).toMatchObject({ runStatus: "completed", runConclusion: "success" });
    requests = [];

    expect(await refresh()).toEqual({ ok: true, value: { kind: "done", read: 0 } });
    expect(requests).toEqual([]);
  });

  it("keeps looking within 30 minutes, then gives the run up as missing and stops reading", async () => {
    await dispatch(FIRST, null);
    context.clock.advance(10 * 60_000);
    await refresh();
    expect(await sendOf(FIRST)).toMatchObject({ runId: null, runStatus: null });

    context.clock.advance(20 * 60_000);
    await refresh();
    expect(await sendOf(FIRST)).toMatchObject({ runId: null, runStatus: "missing" });

    requests = [];
    await refresh();
    expect(requests).toEqual([]);
  });

  it("leaves a dispatch older than 7 days alone", async () => {
    await dispatch(FIRST, 900);
    context.clock.advance(7 * 24 * 60 * 60_000 + 1);

    await refresh();

    expect(requests).toEqual([]);
  });

  it("leaves a run whose read failed for the next scan", async () => {
    await dispatch(FIRST, 900);
    failWith = { status: 500 };
    context.clock.advance(60 * 60_000);

    expect(await refresh()).toEqual({ ok: true, value: { kind: "done", read: 0 } });
    expect(await sendOf(FIRST)).toMatchObject({ runId: 900, runStatus: null });
  });

  it("pauses on a rate limit with the forge's wait", async () => {
    await dispatch(FIRST, 900);
    failWith = { status: 429, headers: { "retry-after": "30" } };

    expect(await refresh()).toEqual({ ok: true, value: { kind: "rate_limited", seconds: 30 } });
  });
});

describe("toDispatchRunStatus", () => {
  const run = (status: string | null): DispatchedRun => ({
    id: 1,
    headSha: null,
    name: "",
    path: QUALITY,
    isCompleted: status === "completed",
    status,
    conclusion: null,
    url: "https://forge.example.test/run",
    createdAt: "2026-11-02T09:00:00Z",
    updatedAt: "2026-11-02T09:00:00Z",
    event: "workflow_dispatch",
  });

  it.each([
    ["queued", "queued"],
    ["waiting", "queued"],
    ["requested", "queued"],
    ["pending", "queued"],
    ["in_progress", "running"],
    ["completed", "completed"],
  ] as const)("reads the forge's %s as %s", (status, expected) => {
    expect(toDispatchRunStatus(run(status))).toBe(expected);
  });
});
