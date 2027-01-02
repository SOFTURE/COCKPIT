// The finished workflow runs of a repository in a window, and the billed jobs of one run, from the forge's Actions API
// (Actions: read). Runner classes, minutes and list prices come from @softure-ai/ci-usage. A rerun of a run's failed jobs
// lists the jobs it did not run again under new ids, with their first start time and runner: those count once.
import { classifyRunner, DEFAULT_PRICES, getJobMinutes, getMinutePrice, getWorkflowName, MAX_RUNS_PER_QUERY, type JobRecord } from "@softure-ai/ci-usage";
import { z } from "zod";
import type { BilledJob } from "../../modules/ci-usage/usage.ts";
import type { ForgeClient, ForgeRead } from "../forge/client.ts";

const PAGE_SIZE = 100;
/** The shortest window a busy repository's list is split into. */
const MIN_WINDOW_MS = 60_000;
/** Jobs of one run read at most; the forge allows 256 jobs per matrix. */
const MAX_JOB_PAGES = 20;

const runSchema = z.object({
  id: z.number().int(),
  name: z.string().nullable().optional(),
  path: z.string().nullable().optional(),
  status: z.string().nullable(),
  updated_at: z.string(),
});
const runsSchema = z.object({ total_count: z.number().int(), workflow_runs: z.array(runSchema) });

const jobSchema = z.object({
  id: z.number().int(),
  run_id: z.number().int(),
  run_attempt: z.number().int().optional(),
  name: z.string(),
  workflow_name: z.string().nullable().optional(),
  started_at: z.string().nullable().optional(),
  completed_at: z.string().nullable().optional(),
  labels: z.array(z.string()),
  runner_group_name: z.string().nullable().optional(),
  runner_name: z.string().nullable().optional(),
});
const jobsSchema = z.object({ total_count: z.number().int(), jobs: z.array(jobSchema) });

export interface FinishedRun {
  readonly id: number;
  readonly name: string;
  readonly path: string;
  readonly updatedAt: string;
}

export interface RunWindow {
  readonly from: Date;
  readonly to: Date;
}

export interface RunList {
  readonly runs: readonly FinishedRun[];
  /** False when a minute held more runs than the forge lists. */
  readonly isComplete: boolean;
}

interface Repository {
  readonly owner: string;
  readonly name: string;
}

function getActionsPath({ owner, name }: Repository): string {
  return `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/actions`;
}

/** The forge's `created` range at second precision; both ends are included. */
function toCreatedRange({ from, to }: RunWindow): string {
  const format = (date: Date): string => date.toISOString().replace(/\.\d{3}Z$/, "Z");
  return encodeURIComponent(`${format(from)}..${format(to)}`);
}

/** Every finished run created in the window; a window with more runs than one query lists is halved. */
export async function listFinishedRuns(client: ForgeClient, repository: Repository, window: RunWindow): Promise<ForgeRead<RunList>> {
  const runs = new Map<number, FinishedRun>();
  let total = 0;
  for (let page = 1; page === 1 || (page - 1) * PAGE_SIZE < Math.min(total, MAX_RUNS_PER_QUERY); page += 1) {
    const answer = await client.getJson(
      `${getActionsPath(repository)}/runs?created=${toCreatedRange(window)}&per_page=${String(PAGE_SIZE)}&page=${String(page)}&exclude_pull_requests=true`,
      runsSchema,
    );
    if (!answer.ok) {
      return answer;
    }
    total = answer.value.total_count;
    const length = window.to.getTime() - window.from.getTime();
    if (total > MAX_RUNS_PER_QUERY && length > MIN_WINDOW_MS) {
      return listHalves(client, repository, window);
    }
    for (const run of answer.value.workflow_runs) {
      if (run.status === "completed") {
        runs.set(run.id, { id: run.id, name: run.name ?? "", path: run.path ?? "", updatedAt: run.updated_at });
      }
    }
    if (answer.value.workflow_runs.length < PAGE_SIZE) {
      break;
    }
  }
  return { ok: true, value: { runs: [...runs.values()], isComplete: total <= MAX_RUNS_PER_QUERY } };
}

async function listHalves(client: ForgeClient, repository: Repository, { from, to }: RunWindow): Promise<ForgeRead<RunList>> {
  const middle = new Date(Math.floor((from.getTime() + to.getTime()) / 2_000) * 1_000);
  const first = await listFinishedRuns(client, repository, { from, to: middle });
  if (!first.ok) {
    return first;
  }
  const second = await listFinishedRuns(client, repository, { from: middle, to });
  if (!second.ok) {
    return second;
  }
  // Both halves include the second they meet in.
  const runs = new Map([...first.value.runs, ...second.value.runs].map((run) => [run.id, run]));
  return { ok: true, value: { runs: [...runs.values()], isComplete: first.value.isComplete && second.value.isComplete } };
}

function toJobRecord(job: z.infer<typeof jobSchema>, run: FinishedRun): JobRecord {
  return {
    id: job.id,
    runId: job.run_id,
    runAttempt: job.run_attempt ?? 1,
    name: job.name,
    workflowName: job.workflow_name ?? run.name,
    workflowPath: run.path,
    startedAt: job.started_at ?? null,
    completedAt: job.completed_at ?? null,
    runUpdatedAt: run.updatedAt,
    labels: job.labels,
    runnerGroupName: job.runner_group_name ?? null,
    runnerName: job.runner_name ?? null,
    htmlUrl: "",
  };
}

function toBilledJob(job: JobRecord): BilledJob | null {
  const minutes = getJobMinutes(job);
  if (minutes === 0 || job.startedAt === null) {
    return null;
  }
  const runner = classifyRunner({ labels: job.labels, runnerGroupName: job.runnerGroupName });
  return {
    id: job.id,
    workflowPath: job.workflowPath,
    workflowName: getWorkflowName(job),
    provider: runner.provider,
    minutes,
    usdPerMinute: getMinutePrice(runner, { prices: DEFAULT_PRICES, ubicloudPremium: false }),
    startedAt: new Date(job.startedAt),
  };
}

/** The jobs of every attempt of a run that a runner took, each once. */
export async function getBilledJobs(client: ForgeClient, repository: Repository, run: FinishedRun): Promise<ForgeRead<BilledJob[]>> {
  const jobs = new Map<string, BilledJob>();
  for (let page = 1; page <= MAX_JOB_PAGES; page += 1) {
    const answer = await client.getJson(`${getActionsPath(repository)}/runs/${String(run.id)}/jobs?filter=all&per_page=${String(PAGE_SIZE)}&page=${String(page)}`, jobsSchema);
    if (!answer.ok) {
      return answer;
    }
    for (const job of answer.value.jobs) {
      const billed = toBilledJob(toJobRecord(job, run));
      const identity = JSON.stringify([job.name, job.started_at, job.runner_name]);
      if (billed !== null && !jobs.has(identity)) {
        jobs.set(identity, billed);
      }
    }
    if (answer.value.jobs.length < PAGE_SIZE) {
      break;
    }
  }
  return { ok: true, value: [...jobs.values()] };
}
