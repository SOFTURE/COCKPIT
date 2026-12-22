// The scan's forge step beside the state: the latest release, the main branch's CI and quality-review runs and the
// doctor result of one project. The main branch's CI is its `ci` run, else its push checks of any workflow (#326). A
// project whose main branch has no CI run (its checks run on pull requests only) gets the CI of its last merged pull
// request instead, labelled with that pull request (CT-7). A failed run with no job never started and is left out (#326). A rate limit stops the scan (the caller retries later); any other failure keeps the last good facts.
import type { RecordForgeFactsInput, FactUpdate } from "../../modules/overview/facts.ts";
import { readDoctor } from "../doctor/read-doctor.ts";
import type { ForgeClient, ForgeRead } from "../forge/client.ts";
import { getLatestMerges } from "../forge/merges.ts";
import { getLatestRelease, type ForgeRelease } from "../forge/releases.ts";
import {
  findLastQualityReview,
  findMainBranchCiRuns,
  getHeadRuns,
  getMainBranchRuns,
  getRunJobs,
  isNeverStartedCandidate,
  isPullRequestCiRun,
  summarizePullRequestCi,
  type RunSummary,
  type WorkflowRun,
} from "../forge/runs.ts";

export type ForgeFactsRead =
  | { readonly kind: "read"; readonly facts: Omit<RecordForgeFactsInput, "key" | "readAt" | "release"> & { readonly release: FactUpdate<ForgeRelease> } }
  | { readonly kind: "rate_limited"; readonly retryAfterSeconds: number | null };

export interface ReadForgeFactsOptions {
  readonly client: ForgeClient;
  readonly owner: string;
  readonly name: string;
  readonly branch: string;
}

/** The pull request a CI result was read from. */
export interface CiPullRequest {
  readonly number: number;
  readonly url: string;
}

/** A CI result as stored: from the main branch (`pullRequest` null) or from the last merged pull request. */
export type StoredCi = RunSummary & { readonly pullRequest: CiPullRequest | null };

type Failure = Exclude<ForgeRead<unknown>, { ok: true }>;

type CiRead =
  | { readonly kind: "read"; readonly ci: StoredCi | null }
  | { readonly kind: "failed"; readonly failure: Failure }
  | { readonly kind: "rate_limited"; readonly retryAfterSeconds: number | null };

type StartedRuns = { readonly kind: "read"; readonly runs: WorkflowRun[] } | { readonly kind: "rate_limited"; readonly retryAfterSeconds: number | null };

/**
 * The runs without the failed ones that never started: a failed run whose latest attempt has no job (a workflow that
 * did not start, e.g. on a bot's pull request) is no red CI (#326). A jobs read that fails otherwise keeps the run.
 */
async function dropNeverStarted({ client, owner, name }: ReadForgeFactsOptions, runs: readonly WorkflowRun[]): Promise<StartedRuns> {
  const started: WorkflowRun[] = [];
  for (const run of runs) {
    if (run.id === null || !isNeverStartedCandidate(run)) {
      started.push(run);
      continue;
    }
    const jobs = await getRunJobs(client, owner, name, run.id);
    if (!jobs.ok && jobs.kind === "rate_limited") {
      return { kind: "rate_limited", retryAfterSeconds: jobs.retryAfterSeconds };
    }
    if (!jobs.ok || jobs.value.length > 0) {
      started.push(run);
    }
  }
  return { kind: "read", runs: started };
}

/** The CI of the last merged pull request's head; null when there is none. A failed read is no missing CI. */
async function readLastMergedCi(options: ReadForgeFactsOptions): Promise<CiRead> {
  const { client, owner, name, branch } = options;
  const merges = await getLatestMerges(client, owner, name, branch);
  if (!merges.ok) {
    return merges.kind === "rate_limited" ? { kind: "rate_limited", retryAfterSeconds: merges.retryAfterSeconds } : { kind: "failed", failure: merges };
  }
  const merge = merges.value[0];
  if (merge === undefined || merge.headSha === null) {
    return { kind: "read", ci: null };
  }
  const runs = await getHeadRuns(client, { owner, name, sha: merge.headSha });
  if (!runs.ok) {
    return runs.kind === "rate_limited" ? { kind: "rate_limited", retryAfterSeconds: runs.retryAfterSeconds } : { kind: "failed", failure: runs };
  }
  const started = await dropNeverStarted(options, runs.value.filter((run) => run.isCompleted && isPullRequestCiRun(run)));
  if (started.kind === "rate_limited") {
    return started;
  }
  const summary = summarizePullRequestCi(started.runs);
  return { kind: "read", ci: summary === null ? null : { ...summary, pullRequest: { number: merge.number, url: merge.url } } };
}

/** How many results of the main branch are looked at to find one whose workflow started. */
const MAX_CI_STEPS = 3;

/** The main branch's CI when it has one, else the last merged pull request's. */
async function readCi(options: ReadForgeFactsOptions, runs: readonly WorkflowRun[]): Promise<CiRead> {
  const mainRuns = findMainBranchCiRuns(runs);
  if (mainRuns.length === 0) {
    return readLastMergedCi(options);
  }
  // A result that never started hides no earlier one: look further back, a few steps at most.
  let candidates = runs;
  let found = mainRuns;
  let started = await dropNeverStarted(options, found);
  for (let step = 1; step < MAX_CI_STEPS && started.kind === "read" && started.runs.length === 0 && found.length > 0; step += 1) {
    const dropped = new Set(found);
    candidates = candidates.filter((run) => !dropped.has(run));
    found = findMainBranchCiRuns(candidates);
    started = await dropNeverStarted(options, found);
  }
  if (started.kind === "rate_limited") {
    return started;
  }
  const main = summarizePullRequestCi(started.runs);
  return { kind: "read", ci: main === null ? null : { ...main, pullRequest: null } };
}

function toFailedUpdate(failure: Failure): { readonly status: "not_readable" | "unavailable" } {
  return { status: failure.kind === "refused" || failure.kind === "unauthorized" || failure.kind === "not_found" ? "not_readable" : "unavailable" };
}

function toUpdate<T, U>(answer: ForgeRead<T>, pick: (value: T) => U): FactUpdate<U> {
  return answer.ok ? { status: "ok", value: pick(answer.value) } : toFailedUpdate(answer);
}

export async function readForgeFacts(options: ReadForgeFactsOptions): Promise<ForgeFactsRead> {
  const { client, owner, name, branch } = options;
  const release = await getLatestRelease(client, owner, name);
  if (!release.ok && release.kind === "rate_limited") {
    return { kind: "rate_limited", retryAfterSeconds: release.retryAfterSeconds };
  }
  const runs = await getMainBranchRuns(client, owner, name, branch);
  if (!runs.ok && runs.kind === "rate_limited") {
    return { kind: "rate_limited", retryAfterSeconds: runs.retryAfterSeconds };
  }
  const doctor = await readDoctor({ client, owner, name, branch, runs });
  if (doctor.kind === "rate_limited") {
    return doctor;
  }
  const ci = runs.ok ? await readCi(options, runs.value) : null;
  if (ci?.kind === "rate_limited") {
    return ci;
  }
  return {
    kind: "read",
    facts: {
      doctor: doctor.doctor,
      release: toUpdate(release, (value) => value),
      runs: ci?.kind === "failed" ? toFailedUpdate(ci.failure) : toUpdate(runs, (value) => ({ ci: ci?.ci ?? null, qualityReview: findLastQualityReview(value) })),
    },
  };
}
