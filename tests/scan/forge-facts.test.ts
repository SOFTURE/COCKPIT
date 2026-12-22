import { fakeFetch, type FakeFetchRoute } from "@softure-ai/testing";
import { describe, expect, it } from "vitest";
import { createForgeClient } from "../../src/forge/client.ts";
import { readForgeFacts } from "../../src/scan/forge-facts.ts";
import { NO_DOCTOR, NO_MERGES, NO_RELEASE, NO_RUNS, scanRoutes, TEST_FORGE_API, type ScanAnswers } from "../support/fake-forge-routes.ts";

const PROJECT = "example-org/alpha-app";

async function read(answers: ScanAnswers, more: readonly FakeFetchRoute[] = []) {
  const forge = fakeFetch([...scanRoutes(PROJECT, { release: NO_RELEASE, doctor: NO_DOCTOR, ...answers }), ...more]);
  const facts = await readForgeFacts({ client: createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch }), owner: "example-org", name: "alpha-app", branch: "main" });
  forge.expectAllUsed();
  if (facts.kind !== "read") throw new Error("readForgeFacts: rate limited");
  return facts.facts.runs;
}

const ciRun = (id: number, conclusion: string, day: number) => ({
  id,
  name: "ci",
  path: ".github/workflows/ci.yml",
  event: "push",
  status: "completed",
  conclusion,
  head_sha: `c${String(id)}`,
  html_url: `https://forge.example.test/run/${String(id)}`,
  created_at: `2026-11-0${String(day)}T09:00:00Z`,
});
const jobs = (id: number, count: number): FakeFetchRoute => ({
  method: "GET",
  url: `${TEST_FORGE_API}/repos/${PROJECT}/actions/runs/${String(id)}/jobs?filter=latest&per_page=100`,
  json: { jobs: Array.from({ length: count }, (_, index) => ({ id: index, name: "test", status: "completed", conclusion: "failure" })) },
});

describe("the CI fact of a project", () => {
  it("is none when the main branch has no CI and no pull request was merged", async () => {
    expect(await read({ runs: NO_RUNS, merges: NO_MERGES })).toEqual({ status: "ok", value: { ci: null, qualityReview: null } });
  });

  it("is not read, never none, when the last merged pull request cannot be read", async () => {
    expect(await read({ runs: NO_RUNS, merges: { status: 502, json: {} } })).toEqual({ status: "unavailable" });
    expect(await read({ runs: NO_RUNS, merges: { status: 403, json: {} } })).toEqual({ status: "not_readable" });
    const merges = { json: [{ number: 12, title: "Fix", html_url: "https://forge.example.test/pull/12", merged_at: "2026-11-02T10:00:00Z", head: { sha: "feed12" } }] };
    expect(await read({ runs: NO_RUNS, merges, headRuns: { sha: "feed12", status: 502, json: {} } })).toEqual({ status: "unavailable" });
  });

  it("is the last run that started, behind one that never did", async () => {
    const runs = { json: { workflow_runs: [ciRun(3, "startup_failure", 3), ciRun(2, "failure", 2), ciRun(1, "success", 1)] } };
    expect(await read({ runs }, [jobs(3, 0), jobs(2, 1)])).toMatchObject({ status: "ok", value: { ci: { result: "failed", url: "https://forge.example.test/run/2" } } });
  });
});
