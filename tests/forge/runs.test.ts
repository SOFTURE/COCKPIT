import { describe, expect, it } from "vitest";
import { fakeFetch } from "@softure-ai/testing";
import { createForgeClient } from "../../src/forge/client.ts";
import { findLastQualityReview, findMainBranchCiRuns, getMainBranchRuns, isCiRun, isMainBranchCiRun, isNeverStartedCandidate, isPullRequestCiRun, isQualityReviewRun, summarizePullRequestCi, summarizeRun, type WorkflowRun } from "../../src/forge/runs.ts";

function run(overrides: Partial<WorkflowRun>): WorkflowRun {
  return {
    id: 1,
    headSha: "abc123",
    name: "ci",
    path: ".github/workflows/ci.yml",
    isCompleted: true,
    conclusion: "success",
    url: "https://forge.example.test/run",
    createdAt: "2026-11-05T10:00:00Z",
    updatedAt: "2026-11-05T10:10:00Z",
    ...overrides,
  };
}

describe("workflow run picking", () => {
  it("recognises CI by its workflow file, with or without a ref suffix, or by name", () => {
    expect(isCiRun(run({}))).toBe(true);
    expect(isCiRun(run({ path: ".github/workflows/ci.yaml@refs/heads/main" }))).toBe(true);
    expect(isCiRun(run({ path: "", name: "CI" }))).toBe(true);
    expect(isCiRun(run({ path: ".github/workflows/ci-usage.yml", name: "ci-usage" }))).toBe(false);
    expect(isCiRun(run({ path: ".github/workflows/quality-review.yml", name: "quality-review" }))).toBe(false);
  });

  it("recognises both quality-review workflows", () => {
    expect(isQualityReviewRun(run({ path: ".github/workflows/quality-review.yml", name: "quality-review" }))).toBe(true);
    expect(isQualityReviewRun(run({ path: ".github/workflows/qr.yml", name: "quality-review-packages" }))).toBe(true);
    expect(isQualityReviewRun(run({}))).toBe(false);
  });

  it("takes the newest completed CI run, skipping one still running", () => {
    const runs = [
      run({ createdAt: "2026-11-06T10:00:00Z", isCompleted: false, conclusion: null, url: "https://forge.example.test/running" }),
      run({ createdAt: "2026-11-05T10:00:00Z", conclusion: "failure", url: "https://forge.example.test/failed" }),
      run({ createdAt: "2026-11-04T10:00:00Z", conclusion: "success", url: "https://forge.example.test/passed" }),
      run({ createdAt: "2026-11-07T10:00:00Z", name: "ci-usage", path: ".github/workflows/ci-usage.yml" }),
    ];
    expect(summarizePullRequestCi(findMainBranchCiRuns(runs))).toEqual({ result: "failed", url: "https://forge.example.test/failed", at: "2026-11-05T10:10:00Z" });
  });

  it("takes the newest quality review even while it runs", () => {
    const runs = [
      run({ name: "quality-review", path: ".github/workflows/quality-review.yml", createdAt: "2026-11-01T10:00:00Z" }),
      run({ name: "quality-review", path: ".github/workflows/quality-review.yml", createdAt: "2026-11-08T10:00:00Z", isCompleted: false, conclusion: null }),
    ];
    expect(findLastQualityReview(runs)?.result).toBe("running");
  });

  it("finds nothing in an empty list", () => {
    expect(findMainBranchCiRuns([])).toEqual([]);
    expect(findLastQualityReview([])).toBeNull();
  });

  it("maps conclusions to results", () => {
    expect(["success", "neutral", "skipped", "failure", "timed_out", "startup_failure", "cancelled", null].map((conclusion) => summarizeRun(run({ conclusion })).result)).toEqual([
      "passed",
      "passed",
      "passed",
      "failed",
      "failed",
      "failed",
      "cancelled",
      "cancelled",
    ]);
  });
});

describe("a pull request's CI", () => {
  const checks = (overrides: Partial<WorkflowRun>) => run({ name: "checks", path: ".github/workflows/checks.yml", ...overrides });

  it("counts every workflow but the quality review and the deploy", () => {
    expect(isPullRequestCiRun(run({}))).toBe(true);
    expect(isPullRequestCiRun(checks({}))).toBe(true);
    expect(isPullRequestCiRun(run({ name: "tests", path: ".github/workflows/tests.yml" }))).toBe(true);
    expect(isPullRequestCiRun(run({ name: "quality-review", path: ".github/workflows/quality-review.yml" }))).toBe(false);
    expect(isPullRequestCiRun(run({ name: "deploy", path: ".github/workflows/deploy.yml" }))).toBe(false);
    expect(isPullRequestCiRun(run({ name: "Deploy", path: "" }))).toBe(false);
  });

  it("is failed when any counted workflow failed, linking that run, at the newest change", () => {
    const summary = summarizePullRequestCi([
      run({ url: "ci", updatedAt: "2026-11-05T10:20:00Z" }),
      checks({ conclusion: "failure", url: "checks", createdAt: "2026-11-05T09:00:00Z", updatedAt: "2026-11-05T09:30:00Z" }),
    ]);
    expect(summary).toEqual({ result: "failed", url: "checks", at: "2026-11-05T10:20:00Z" });
  });

  it("is passed when every counted workflow passed, linking the newest run", () => {
    const summary = summarizePullRequestCi([
      run({ url: "ci", createdAt: "2026-11-05T09:00:00Z" }),
      checks({ url: "checks", createdAt: "2026-11-05T11:00:00Z", updatedAt: "2026-11-05T11:05:00Z" }),
    ]);
    expect(summary).toEqual({ result: "passed", url: "checks", at: "2026-11-05T11:05:00Z" });
  });

  it("ignores a failed deploy, a failed quality review and a run still going", () => {
    const summary = summarizePullRequestCi([
      run({ url: "ci" }),
      run({ name: "deploy", path: ".github/workflows/deploy.yml", conclusion: "failure", url: "deploy" }),
      run({ name: "quality-review", path: ".github/workflows/quality-review.yml", conclusion: "failure", url: "qr" }),
      checks({ isCompleted: false, conclusion: null, url: "checks-running" }),
    ]);
    expect(summary).toEqual({ result: "passed", url: "ci", at: "2026-11-05T10:10:00Z" });
  });

  it("lets a rerun replace its failed attempt", () => {
    const summary = summarizePullRequestCi([
      run({ conclusion: "failure", url: "first", createdAt: "2026-11-05T09:00:00Z", updatedAt: "2026-11-05T09:10:00Z" }),
      run({ url: "rerun", createdAt: "2026-11-05T10:00:00Z", updatedAt: "2026-11-05T10:10:00Z" }),
    ]);
    expect(summary).toEqual({ result: "passed", url: "rerun", at: "2026-11-05T10:10:00Z" });
  });

  it("is cancelled when nothing failed but a workflow was cancelled", () => {
    expect(summarizePullRequestCi([run({ url: "ci" }), checks({ conclusion: "cancelled", url: "checks" })])?.result).toBe("cancelled");
  });

  it("is null when no counted workflow finished", () => {
    expect(summarizePullRequestCi([])).toBeNull();
    expect(summarizePullRequestCi([run({ isCompleted: false, conclusion: null })])).toBeNull();
    expect(summarizePullRequestCi([run({ name: "deploy", path: ".github/workflows/deploy.yml" })])).toBeNull();
  });
});

describe("main branch CI picking (#326)", () => {
  it("never takes the roadmap sync after a merge for the branch's CI", () => {
    const sync = run({ name: "roadmap-sync", path: ".github/workflows/roadmap-sync.yml", event: "push", createdAt: "2026-11-09T10:00:00Z" });
    const tests = run({ name: "tests", path: ".github/workflows/tests.yml", event: "push", conclusion: "failure" });
    expect(findMainBranchCiRuns([sync])).toEqual([]);
    expect(findMainBranchCiRuns([sync, tests])).toEqual([tests]);
  });

  const push = (overrides: Partial<WorkflowRun>): WorkflowRun => run({ event: "push", ...overrides });

  it("counts a ci.yml run, or a push run of any workflow but quality review and deploy", () => {
    expect(isMainBranchCiRun(run({}))).toBe(true);
    expect(isMainBranchCiRun(push({ name: "context-doctor", path: ".github/workflows/context-doctor.yml" }))).toBe(true);
    expect(isMainBranchCiRun(run({ name: "context-doctor", path: ".github/workflows/context-doctor.yml" }))).toBe(false);
    expect(isMainBranchCiRun(run({ event: "schedule", name: "ci-usage", path: ".github/workflows/ci-usage.yml" }))).toBe(false);
    expect(isMainBranchCiRun(run({ event: "workflow_dispatch", name: "auto-release", path: ".github/workflows/auto-release.yml" }))).toBe(false);
    expect(isMainBranchCiRun(push({ name: "quality-review", path: ".github/workflows/quality-review.yml" }))).toBe(false);
    expect(isMainBranchCiRun(push({ name: "deploy", path: ".github/workflows/deploy.yml" }))).toBe(false);
  });

  it("keeps a ci.yml run first when the branch has one", () => {
    const runs = [
      push({ name: "tests", path: ".github/workflows/tests.yml", conclusion: "failure", createdAt: "2026-11-06T10:00:00Z", url: "tests" }),
      run({ createdAt: "2026-11-05T10:00:00Z", url: "ci" }),
    ];
    expect(findMainBranchCiRuns(runs).map((found) => found.url)).toEqual(["ci"]);
  });

  it("keeps the last result behind a run a newer push cancelled", () => {
    const failed = run({ conclusion: "failure", createdAt: "2026-11-05T10:00:00Z" });
    const cancelled = run({ id: 2, conclusion: "cancelled", createdAt: "2026-11-06T10:00:00Z" });
    const running = run({ id: 3, isCompleted: false, conclusion: null, createdAt: "2026-11-07T10:00:00Z" });
    expect(findMainBranchCiRuns([running, cancelled, failed])).toEqual([failed]);
    expect(findMainBranchCiRuns([running, cancelled])).toEqual([cancelled]);
  });

  it("without ci.yml takes every completed push check of the newest commit, newest per workflow", () => {
    const runs = [
      push({ headSha: "new", name: "context-doctor", path: ".github/workflows/context-doctor.yml", createdAt: "2026-11-06T10:00:00Z", url: "doctor-new" }),
      push({ headSha: "new", name: "tests", path: ".github/workflows/tests.yml", conclusion: "failure", createdAt: "2026-11-06T09:59:00Z", url: "tests-new" }),
      push({ headSha: "new", name: "build", path: ".github/workflows/build.yml", isCompleted: false, conclusion: null, createdAt: "2026-11-06T10:01:00Z", url: "build-running" }),
      push({ headSha: "old", name: "context-doctor", path: ".github/workflows/context-doctor.yml", createdAt: "2026-11-05T10:00:00Z", url: "doctor-old" }),
      run({ event: "workflow_dispatch", headSha: "newer", name: "quality-review", path: ".github/workflows/quality-review.yml", createdAt: "2026-11-07T10:00:00Z", url: "qr" }),
      run({ event: "schedule", headSha: "newer", name: "ci-usage", path: ".github/workflows/ci-usage.yml", createdAt: "2026-11-07T11:00:00Z", url: "usage" }),
    ];
    expect(findMainBranchCiRuns(runs).map((found) => found.url).sort()).toEqual(["doctor-new", "tests-new"]);
    expect(summarizePullRequestCi(findMainBranchCiRuns(runs))?.result).toBe("failed");
  });

  it("finds none when the branch has only scheduled, dispatched or unfinished runs", () => {
    expect(
      findMainBranchCiRuns([
        run({ event: "schedule", name: "ci-usage", path: ".github/workflows/ci-usage.yml" }),
        push({ name: "tests", path: ".github/workflows/tests.yml", isCompleted: false, conclusion: null }),
      ]),
    ).toEqual([]);
  });

  it("asks for the jobs only of a finished failed run with an id", () => {
    expect(isNeverStartedCandidate(run({ conclusion: "failure" }))).toBe(true);
    expect(isNeverStartedCandidate(run({ conclusion: "startup_failure" }))).toBe(true);
    expect(isNeverStartedCandidate(run({ conclusion: "success" }))).toBe(false);
    expect(isNeverStartedCandidate(run({ conclusion: "cancelled" }))).toBe(false);
    expect(isNeverStartedCandidate(run({ conclusion: "failure", id: null }))).toBe(false);
    expect(isNeverStartedCandidate(run({ isCompleted: false, conclusion: null }))).toBe(false);
  });
});

describe("getMainBranchRuns", () => {
  const answer = (overrides: Record<string, unknown>) => ({ id: 1, name: "ci", path: ".github/workflows/ci.yml", status: "completed", conclusion: "success", html_url: "https://forge.example.test/own", created_at: "2026-11-05T10:00:00Z", event: "push", ...overrides });

  it("leaves out runs of a fork's branch of the same name, which the forge lists too", async () => {
    const forge = fakeFetch([
      {
        method: "GET",
        url: /\/actions\/runs\?branch=main/,
        json: {
          workflow_runs: [
            answer({ event: "pull_request", conclusion: "failure", html_url: "https://forge.example.test/fork", head_repository: { full_name: "stranger/alpha-app" } }),
            answer({ event: "pull_request", conclusion: "failure", html_url: "https://forge.example.test/deleted-fork", head_repository: null }),
            answer({ head_repository: { full_name: "Example-Org/alpha-app" } }),
            answer({ html_url: "https://forge.example.test/unnamed" }),
          ],
        },
      },
    ]);
    const runs = await getMainBranchRuns(createForgeClient({ token: "t", baseUrl: "https://forge.example.test", fetch: forge.fetch }), "example-org", "alpha-app", "main");

    expect(runs.ok && runs.value.map((one) => one.url)).toEqual(["https://forge.example.test/own", "https://forge.example.test/unnamed"]);
  });

  const busyPage = (overrides: Record<string, unknown> = {}) => ({
    workflow_runs: Array.from({ length: 100 }, (_, index) => answer({ id: index, name: "usage", path: ".github/workflows/usage.yml", event: "schedule", html_url: `https://forge.example.test/usage/${String(index)}`, ...overrides })),
  });
  const workflow = (file: string) => ({ name: file, path: `.github/workflows/${file}`, state: "active" });
  const readBusy = (routes: Parameters<typeof fakeFetch>[0]) => {
    const forge = fakeFetch(routes);
    return getMainBranchRuns(createForgeClient({ token: "t", baseUrl: "https://forge.example.test", fetch: forge.fetch }), "example-org", "alpha-app", "main");
  };

  it("reads the last quality review and ci run from their own workflows when a full page holds neither", async () => {
    const runs = await readBusy([
      { method: "GET", url: /\/actions\/runs\?branch=main/, json: busyPage() },
      { method: "GET", url: /\/actions\/workflows\?per_page=100$/, json: { workflows: ["ci.yml", "quality-review.yml", "usage.yml"].map(workflow) } },
      { method: "GET", url: /\/actions\/workflows\/ci\.yml\/runs\?branch=main&/, json: { workflow_runs: [answer({ conclusion: "failure", html_url: "https://forge.example.test/ci" })] } },
      {
        method: "GET",
        url: /\/actions\/workflows\/quality-review\.yml\/runs\?branch=main&/,
        json: { workflow_runs: [answer({ path: ".github/workflows/quality-review.yml", conclusion: "failure", html_url: "https://forge.example.test/review" })] },
      },
    ]);

    const value = runs.ok ? runs.value : [];
    expect(findLastQualityReview(value)).toMatchObject({ result: "failed", url: "https://forge.example.test/review" });
    expect(findMainBranchCiRuns(value).map((one) => one.url)).toEqual(["https://forge.example.test/ci"]);
  });

  it("reads only the first page when it holds a ci run and a quality review", async () => {
    const page = busyPage().workflow_runs;
    const runs = await readBusy([
      { method: "GET", url: /\/actions\/runs\?branch=main/, json: { workflow_runs: [...page.slice(2), answer({}), answer({ path: ".github/workflows/quality-review.yml", html_url: "https://forge.example.test/review" })] } },
    ]);

    expect(runs.ok && runs.value).toHaveLength(100);
  });

  it("fails the read when the older runs cannot be read, so a review never reads as none", async () => {
    const runs = await readBusy([
      { method: "GET", url: /\/actions\/runs\?branch=main/, json: busyPage() },
      { method: "GET", url: /\/actions\/workflows\?per_page=100$/, status: 404, json: { message: "Not Found" } },
    ]);

    expect(runs).toMatchObject({ ok: false, kind: "not_found" });
  });

  it("reads a refusal that names a wait as the forge asking to slow down", async () => {
    const forge = fakeFetch([{ method: "GET", url: /./, status: 403, headers: { "retry-after": "60", "x-ratelimit-remaining": "4800" }, json: { message: "secondary rate limit" } }]);
    const runs = await getMainBranchRuns(createForgeClient({ token: "t", baseUrl: "https://forge.example.test", fetch: forge.fetch }), "example-org", "alpha-app", "main");

    expect(runs).toEqual({ ok: false, kind: "rate_limited", retryAfterSeconds: 60 });
  });
});
