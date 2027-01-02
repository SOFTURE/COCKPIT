import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { findTestedMerge, SKIPPABLE_JOBS } from "../../scripts/ci-scope/find-tested-merge.ts";

const REPOSITORY = "example/app";
const MERGE = "a".repeat(40);
const HEAD = "b".repeat(40);
const PARENT = "c".repeat(40);

type Facts = {
  pull: Record<string, unknown>;
  mergeTree: string;
  headTree: string;
  behindBy: number | undefined;
  run: Record<string, unknown>;
  jobs: { name: string; conclusion: string }[];
};

function getFacts(overrides: Partial<Facts> = {}): Facts {
  return {
    pull: { number: 7, merge_commit_sha: MERGE, merged_at: "2026-03-02T10:00:00Z", base: { ref: "master" }, head: { sha: HEAD, repo: { full_name: REPOSITORY } } },
    mergeTree: "tree-1",
    headTree: "tree-1",
    behindBy: 0,
    run: { id: 20, head_sha: HEAD, status: "completed", conclusion: "success", run_attempt: 1, html_url: "https://forge.example.test/runs/20" },
    jobs: SKIPPABLE_JOBS.map((name) => ({ name, conclusion: "success" })),
    ...overrides,
  };
}

/** Answers the paths the decision reads; `extra` replaces single answers. */
function decide(facts: Facts, extra: Record<string, unknown> = {}) {
  const answers: Record<string, unknown> = {
    [`/commits/${MERGE}/pulls?per_page=100`]: [facts.pull],
    [`/commits/${MERGE}`]: { commit: { tree: { sha: facts.mergeTree } }, parents: [{ sha: PARENT }, { sha: HEAD }] },
    [`/commits/${HEAD}`]: { commit: { tree: { sha: facts.headTree } } },
    [`/compare/${PARENT}...${HEAD}?per_page=1`]: { behind_by: facts.behindBy },
    [`/actions/workflows/ci.yml/runs?event=pull_request&head_sha=${HEAD}&per_page=100`]: { workflow_runs: [facts.run] },
    "/actions/runs/20/jobs?per_page=100": { jobs: facts.jobs },
    ...extra,
  };
  return findTestedMerge({
    repository: REPOSITORY,
    branch: "master",
    sha: MERGE,
    getJson: (path) => (path in answers ? Promise.resolve(answers[path]) : Promise.reject(new Error(`unexpected read ${path}`))),
  });
}

describe("tested merge: when CI on master reuses the pull request's result", () => {
  it("reuses a first-attempt green run on the same tree", async () => {
    expect(await decide(getFacts())).toEqual({
      isTested: true,
      reason: "pull request #7 tested this tree green: https://forge.example.test/runs/20",
    });
  });

  const pull = getFacts().pull;
  const run = getFacts().run;
  const noMerge = "the commit is not the merge of a pull request from this repository";
  it.each<[string, Partial<Facts>, string]>([
    ["a pull request that only contains the commit", { pull: { ...pull, merge_commit_sha: HEAD } }, noMerge],
    ["a pull request that is not merged", { pull: { ...pull, merged_at: null } }, noMerge],
    ["a merge into another branch", { pull: { ...pull, base: { ref: "next" } } }, noMerge],
    ["a pull request from a fork", { pull: { ...pull, head: { sha: HEAD, repo: { full_name: "someone/app" } } } }, noMerge],
    ["a pull request whose repository is gone", { pull: { ...pull, head: { sha: HEAD, repo: null } } }, noMerge],
    ["another tree", { mergeTree: "tree-2" }, "the merge has another tree than pull request #7"],
    ["a branch behind master", { behindBy: 1 }, "pull request #7 did not hold the newest master"],
    ["an unreadable comparison", { behindBy: undefined }, "pull request #7 did not hold the newest master"],
    ["a run on another commit", { run: { ...run, head_sha: PARENT } }, "pull request #7 has no CI run on its last commit"],
    ["a run still going", { run: { ...run, status: "in_progress", conclusion: null } }, "the CI run of pull request #7 is not green"],
    ["a red run", { run: { ...run, conclusion: "failure" } }, "the CI run of pull request #7 is not green"],
    ["a run green only on a rerun", { run: { ...run, run_attempt: 2 } }, "the CI run of pull request #7 was green only on a rerun"],
    ["a skipped job", { jobs: getFacts().jobs.map((job) => (job.name === "e2e" ? { ...job, conclusion: "skipped" } : job)) }, "pull request #7 did not run e2e"],
    ["no jobs", { jobs: [] }, "pull request #7 did not run gates, e2e, deploy-dry-run, cli-package"],
  ])("runs everything for %s", async (_case, overrides, reason) => {
    expect(await decide(getFacts(overrides))).toEqual({ isTested: false, reason });
  });

  it("runs everything for a push without a pull request", async () => {
    expect(await decide(getFacts(), { [`/commits/${MERGE}/pulls?per_page=100`]: [] })).toEqual({ isTested: false, reason: noMerge });
  });

  it("decides by the newest run on the commit", async () => {
    const runs = { workflow_runs: [run, { ...run, id: 21, conclusion: "failure" }] };
    const path = `/actions/workflows/ci.yml/runs?event=pull_request&head_sha=${HEAD}&per_page=100`;
    expect((await decide(getFacts(), { [path]: runs })).reason).toBe("the CI run of pull request #7 is not green");
  });

  it("takes an answer in another shape as not tested", async () => {
    const answer = { message: "Not Found" };
    expect((await decide(getFacts(), { [`/commits/${MERGE}/pulls?per_page=100`]: answer })).isTested).toBe(false);
    expect((await decide(getFacts(), { [`/commits/${MERGE}`]: answer, [`/commits/${HEAD}`]: answer })).isTested).toBe(false);
  });

  it("passes a failed read on, so the step fails and leaves its output empty", async () => {
    const getJson = () => Promise.reject(new Error("HTTP 502"));
    await expect(findTestedMerge({ repository: REPOSITORY, branch: "master", sha: MERGE, getJson })).rejects.toThrow("HTTP 502");
  });
});

type Step = { id?: string; if?: string; run?: string; "continue-on-error"?: boolean };
type Job = { needs?: string; if?: string; outputs?: Record<string, string>; steps: Step[] };

describe("tested merge: the ci workflow", () => {
  const { jobs } = parse(readFileSync(".github/workflows/ci.yml", "utf8")) as { jobs: Record<string, Job> };

  it("skips exactly the jobs the decision checked, and only on its plain yes", () => {
    const conditional = Object.entries(jobs).filter(([, job]) => job.if !== undefined);
    expect(conditional.map(([name]) => name).sort()).toEqual([...SKIPPABLE_JOBS].sort());
    for (const [, job] of conditional) {
      expect(job.needs).toBe("context-doctor");
      // `!cancelled()` runs the job also after a red doctor; a skipped required check would count as passed.
      expect(job.if).toBe("${{ !cancelled() && needs.context-doctor.outputs.is-tested-merge != 'true' }}");
    }
  });

  it("decides on a push only, and never turns the doctor red", () => {
    const step = jobs["context-doctor"]?.steps.find(({ id }) => id === "tested-merge");
    expect(step).toMatchObject({
      if: "github.event_name == 'push'",
      run: "node scripts/ci-scope/report-tested-merge.ts",
      "continue-on-error": true,
    });
    expect(jobs["context-doctor"]?.outputs).toEqual({ "is-tested-merge": "${{ steps.tested-merge.outputs.is-tested-merge }}" });
  });
});
