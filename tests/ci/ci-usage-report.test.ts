import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import {
  buildUsageReport,
  formatUsageReport,
  parseJobs,
  parseRuns,
  type UsageJob,
} from "../../scripts/ci-usage/build-usage-report.ts";

const RUN = { id: 7, path: ".github/workflows/ci.yml", event: "push" };
const SINCE = new Date("2026-03-02T05:00:00Z");
const UNTIL = new Date("2026-03-09T05:00:00Z");

function getJob(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    name: "gates",
    conclusion: "success",
    labels: ["ubuntu-latest"],
    run_attempt: 1,
    started_at: "2026-03-03T10:00:00Z",
    completed_at: "2026-03-03T10:04:30Z",
    ...overrides,
  };
}

function getUsage(overrides: Partial<UsageJob> = {}): UsageJob {
  return { workflow: "ci.yml", job: "gates", event: "push", runner: "ubuntu-latest", minutes: 10, isRerun: false, ...overrides };
}

function getReport(jobs: UsageJob[], weeklyBudgetMinutes = 100) {
  return buildUsageReport({ jobs, since: SINCE, until: UNTIL, weeklyBudgetMinutes });
}

describe("CI usage: reading the forge", () => {
  it("counts a job's minutes from its start to its end, failed jobs included", () => {
    expect(parseJobs({ jobs: [getJob({ conclusion: "failure" })] }, RUN)).toEqual([getUsage({ minutes: 4.5 })]);
  });

  it("names a workflow by its file and a dynamic one by its path", () => {
    const dynamic = { ...RUN, path: "dynamic/github-code-scanning/codeql" };
    expect(parseJobs({ jobs: [getJob()] }, dynamic)[0]?.workflow).toBe("github-code-scanning/codeql");
  });

  it("leaves out skipped jobs and jobs still running", () => {
    const jobs = [getJob({ conclusion: "skipped" }), getJob({ conclusion: null, completed_at: null })];
    expect(parseJobs({ jobs }, RUN)).toEqual([]);
  });

  it("counts a job that ended before it started as zero minutes", () => {
    const [job] = parseJobs({ jobs: [getJob({ completed_at: "2026-03-03T09:59:59Z" })] }, RUN);
    expect(job?.minutes).toBe(0);
  });

  it("marks the jobs of a later attempt as reruns", () => {
    expect(parseJobs({ jobs: [getJob({ run_attempt: 2 })] }, RUN)[0]?.isRerun).toBe(true);
  });

  it("refuses an answer in another shape instead of reporting zero", () => {
    expect(() => parseRuns({ message: "Not Found" })).toThrow('no list "workflow_runs"');
    expect(() => parseRuns({ workflow_runs: [{ id: 1 }] })).toThrow("without an id, a path or an event");
  });
});

describe("CI usage: the report", () => {
  it("sums jobs per workflow, job, event and runner, the largest first", () => {
    const report = getReport([
      getUsage(),
      getUsage({ minutes: 5, isRerun: true }),
      getUsage({ job: "e2e", minutes: 40 }),
      getUsage({ event: "pull_request", minutes: 1 }),
    ]);
    expect(report.totalMinutes).toBe(56);
    expect(report.rows.map(({ job, event, jobs, minutes, reruns }) => [job, event, jobs, minutes, reruns])).toEqual([
      ["e2e", "push", 1, 40, 0],
      ["gates", "push", 2, 15, 1],
      ["gates", "pull_request", 1, 1, 0],
    ]);
  });

  it("has a finding only above the budget", () => {
    expect(getReport([getUsage({ minutes: 100 })]).findings).toEqual([]);
    expect(getReport([getUsage({ minutes: 100.5 })]).findings).toEqual([
      "CI used 100.5 job minutes, over the budget of 100.0.",
    ]);
  });

  it("scales the weekly budget to the days measured", () => {
    const until = new Date("2026-03-16T05:00:00Z");
    expect(buildUsageReport({ jobs: [], since: SINCE, until, weeklyBudgetMinutes: 100 }).budgetMinutes).toBe(200);
  });

  it.each(["ubuntu-latest", "ubuntu-slim", "ubuntu-24.04", "ubuntu-24.04-arm", "macos-15"])("takes %s for free", (runner) => {
    expect(getReport([getUsage({ runner })]).paidMinutes).toBe(0);
  });

  it.each(["ubuntu-latest-8-cores", "another-provider-standard-2", "self-hosted, linux"])("reports %s as a finding", (runner) => {
    const report = getReport([getUsage({ runner })]);
    expect(report.paidMinutes).toBe(10);
    expect(report.findings).toHaveLength(1);
  });

  it("writes a table a job name cannot break, and says when nothing ran", () => {
    expect(formatUsageReport(getReport([getUsage({ job: "test (a|b)" })]))).toContain(
      "| ci.yml | test (a\\|b) | push | ubuntu-latest | 1 | 0 | 10.0 | 100% |",
    );
    expect(formatUsageReport(getReport([]))).toContain("**0.0 job minutes**");
  });
});

describe("ci-usage workflow", () => {
  const workflow = parse(readFileSync(".github/workflows/ci-usage.yml", "utf8")) as {
    on: Record<string, unknown>;
    permissions: Record<string, string>;
    jobs: Record<string, { "runs-on": string }>;
  };

  it("runs once a week and on demand, never on a push or a pull request", () => {
    expect(Object.keys(workflow.on).sort()).toEqual(["schedule", "workflow_dispatch"]);
    expect(workflow.on.schedule).toEqual([{ cron: "17 5 * * 1" }]);
  });

  it("is one job on the smallest runner that can write issues only", () => {
    expect(Object.values(workflow.jobs).map((job) => job["runs-on"])).toEqual(["ubuntu-slim"]);
    expect(workflow.permissions).toEqual({ contents: "read", actions: "read", issues: "write" });
  });
});
