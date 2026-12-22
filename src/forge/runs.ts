// The newest workflow runs on a repository's main branch, and which of them are its CI and its quality review.
// SOFTURE projects run CI as the workflow `ci` (`.github/workflows/ci.yml`) and the quality review as
// `quality-review` (or `quality-review-packages`), from `@softure-ai/quality-review`'s examples.
// Also the check runs of a commit, their annotations and the jobs of a workflow run (a job is a check run), which
// the doctor read (`src/doctor/read-doctor.ts`) uses.
import { z } from "zod";
import type { ForgeClient, ForgeRead } from "./client.ts";
import { getWorkflowFile as getFileOfPath, listWorkflows } from "./workflows.ts";

/** Runs read per project and scan: one page, newest first. */
export const RUNS_PER_READ = 100;

const runSchema = z.object({
  id: z.number().int().optional(),
  head_sha: z.string().optional(),
  name: z.string().nullable().optional(),
  path: z.string().nullable().optional(),
  status: z.string().nullable(),
  conclusion: z.string().nullable(),
  html_url: z.string(),
  created_at: z.string(),
  updated_at: z.string().nullable().optional(),
  event: z.string().nullable().optional(),
  head_repository: z.object({ full_name: z.string() }).nullable().optional(),
});
type RunAnswer = z.infer<typeof runSchema>;

const runsSchema = z.object({ workflow_runs: z.array(runSchema) });

export interface WorkflowRun {
  /** Null only in answers that leave it out. */
  readonly id: number | null;
  /** The commit the run ran on; null only in answers that leave it out. */
  readonly headSha: string | null;
  readonly name: string;
  /** The workflow file, e.g. `.github/workflows/ci.yml`. */
  readonly path: string;
  readonly isCompleted: boolean;
  readonly conclusion: string | null;
  readonly url: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  /** What started the run, e.g. `push`, `schedule` or `workflow_dispatch`; null or absent when the answer leaves it out. */
  readonly event?: string | null;
}

/** A run a dispatch may have started (WD-3): a workflow run with its forge status and what started it. */
export interface DispatchedRun extends WorkflowRun {
  /** The forge's status: `queued`, `in_progress`, `completed`, `waiting`, …; null only in answers that leave it out. */
  readonly status: string | null;
  readonly event: string | null;
}

/** A run's outcome as the overview shows it. */
export type RunResult = "passed" | "failed" | "cancelled" | "running";

export interface RunSummary {
  readonly result: RunResult;
  readonly url: string;
  /** When the run last changed (finished, for a completed run). */
  readonly at: string;
}

const FAILED_CONCLUSIONS = new Set(["failure", "timed_out", "startup_failure"]);
const PASSED_CONCLUSIONS = new Set(["success", "neutral", "skipped"]);

function toWorkflowRun(run: RunAnswer): WorkflowRun {
  return {
    id: run.id ?? null,
    headSha: run.head_sha ?? null,
    name: run.name ?? "",
    path: run.path ?? "",
    isCompleted: run.status === "completed",
    conclusion: run.conclusion,
    url: run.html_url,
    createdAt: run.created_at,
    updatedAt: run.updated_at ?? run.created_at,
    event: run.event ?? null,
  };
}

function toDispatchedRun(run: RunAnswer): DispatchedRun {
  return { ...toWorkflowRun(run), status: run.status, event: run.event ?? null };
}

/**
 * Whether a run ran on the repository's own code. The forge matches `branch` against a run's head branch by name only, so
 * a pull request from a fork's branch of the same name is listed with the main branch's runs, with a workflow file its
 * author wrote. A run whose head repository is gone was a fork's when a pull request started it.
 */
export function isOwnRun(run: { readonly head_repository?: { readonly full_name: string } | null | undefined; readonly event?: string | null | undefined }, fullName: string): boolean {
  if (run.head_repository === undefined || run.head_repository === null) {
    return run.event !== "pull_request" && run.event !== "pull_request_target";
  }
  return run.head_repository.full_name.toLowerCase() === fullName.toLowerCase();
}

async function getRuns(client: ForgeClient, path: string): Promise<ForgeRead<WorkflowRun[]>> {
  const answer = await client.getJson(path, runsSchema);
  return answer.ok ? { ok: true, value: answer.value.workflow_runs.map(toWorkflowRun) } : answer;
}

/** One workflow run by its id (WD-3; Actions: read is enough). */
export async function getRun(client: ForgeClient, owner: string, name: string, runId: number): Promise<ForgeRead<DispatchedRun>> {
  const answer = await client.getJson(`${repositoryPath(owner, name)}/actions/runs/${String(runId)}`, runSchema);
  return answer.ok ? { ok: true, value: toDispatchedRun(answer.value) } : answer;
}

export interface DispatchRunsQuery {
  readonly owner: string;
  readonly name: string;
  /** The workflow's file name, e.g. `quality.yml`. */
  readonly workflowFile: string;
  readonly ref: string;
  /** Runs created at or after this time. */
  readonly since: Date;
}

/** The runs a `workflow_dispatch` of one workflow started on one ref since a time, newest first (WD-3). */
export async function getDispatchRuns(client: ForgeClient, query: DispatchRunsQuery): Promise<ForgeRead<DispatchedRun[]>> {
  const path =
    `${repositoryPath(query.owner, query.name)}/actions/workflows/${encodeURIComponent(query.workflowFile)}/runs` +
    `?event=workflow_dispatch&branch=${encodeURIComponent(query.ref)}` +
    `&created=${encodeURIComponent(`>=${query.since.toISOString().replace(/\.\d{3}Z$/, "Z")}`)}&per_page=${String(RUNS_PER_READ)}`;
  const answer = await client.getJson(path, runsSchema);
  return answer.ok ? { ok: true, value: answer.value.workflow_runs.map(toDispatchedRun) } : answer;
}

/** Runs read of one workflow that the newest page of all workflows did not reach. */
const RUNS_PER_WORKFLOW = 5;

/**
 * The newest runs of the workflows whose file `matches`, read from each workflow's own list. A failed read fails the
 * whole answer: a missing run must never read as a workflow that never ran.
 */
async function getOlderRuns(client: ForgeClient, target: { readonly owner: string; readonly name: string; readonly branch: string }, matches: (file: string) => boolean): Promise<ForgeRead<WorkflowRun[]>> {
  const { owner, name, branch } = target;
  const workflows = await listWorkflows(client, owner, name);
  if (!workflows.ok) {
    return workflows;
  }
  const older: WorkflowRun[] = [];
  for (const file of workflows.value.map((workflow) => getFileOfPath(workflow.path)).filter((file) => matches(file.toLowerCase()))) {
    const answer = await client.getJson(
      `${repositoryPath(owner, name)}/actions/workflows/${encodeURIComponent(file)}/runs?branch=${encodeURIComponent(branch)}&per_page=${String(RUNS_PER_WORKFLOW)}&exclude_pull_requests=true`,
      runsSchema,
    );
    if (!answer.ok) {
      return answer;
    }
    older.push(...answer.value.workflow_runs.filter((run) => isOwnRun(run, `${owner}/${name}`)).map(toWorkflowRun));
  }
  return { ok: true, value: older };
}

/**
 * The newest runs on the main branch. A busy branch fills the page within days, so when a full page holds no finished
 * `ci` run or no quality review (started by hand, so rare), those are read from their own workflows.
 */
export async function getMainBranchRuns(client: ForgeClient, owner: string, name: string, branch: string): Promise<ForgeRead<WorkflowRun[]>> {
  const path =
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/actions/runs` +
    `?branch=${encodeURIComponent(branch)}&per_page=${String(RUNS_PER_READ)}&exclude_pull_requests=true`;
  const answer = await client.getJson(path, runsSchema);
  if (!answer.ok) {
    return answer;
  }
  const runs = answer.value.workflow_runs.filter((run) => isOwnRun(run, `${owner}/${name}`)).map(toWorkflowRun);
  const lacksCi = !runs.some((run) => run.isCompleted && isCiRun(run));
  const lacksQualityReview = !runs.some(isQualityReviewRun);
  if (answer.value.workflow_runs.length < RUNS_PER_READ || (!lacksCi && !lacksQualityReview)) {
    return { ok: true, value: runs };
  }
  const older = await getOlderRuns(client, { owner, name, branch }, (file) => (lacksCi && isCiFile(file)) || (lacksQualityReview && file.startsWith(QUALITY_REVIEW_PREFIX)));
  if (!older.ok) {
    return older;
  }
  const known = new Set(runs.map((run) => run.url));
  return { ok: true, value: [...runs, ...older.value.filter((run) => !known.has(run.url))] };
}

export interface HeadRunsQuery {
  readonly owner: string;
  readonly name: string;
  readonly sha: string;
}

/** Every workflow run at one commit, e.g. a pull request's head (Actions: read is enough). */
export async function getHeadRuns(client: ForgeClient, query: HeadRunsQuery): Promise<ForgeRead<WorkflowRun[]>> {
  const path =
    `/repos/${encodeURIComponent(query.owner)}/${encodeURIComponent(query.name)}/actions/runs` +
    `?head_sha=${encodeURIComponent(query.sha)}&per_page=${String(RUNS_PER_READ)}`;
  return getRuns(client, path);
}

const QUALITY_REVIEW_PREFIX = "quality-review";

function isCiFile(file: string): boolean {
  return file === "ci.yml" || file === "ci.yaml";
}

function getWorkflowFile(run: WorkflowRun): string {
  // A run's path may carry a ref suffix (`.github/workflows/ci.yml@refs/heads/main`).
  return (run.path.split("@")[0] ?? "").split("/").pop()?.toLowerCase() ?? "";
}

export function isCiRun(run: WorkflowRun): boolean {
  const file = getWorkflowFile(run);
  return isCiFile(file) || (file === "" && run.name.toLowerCase() === "ci");
}

export function isQualityReviewRun(run: WorkflowRun): boolean {
  return getWorkflowFile(run).startsWith(QUALITY_REVIEW_PREFIX) || run.name.toLowerCase().startsWith(QUALITY_REVIEW_PREFIX);
}

function isDeployRun(run: WorkflowRun): boolean {
  const file = getWorkflowFile(run);
  return file === "deploy.yml" || file === "deploy.yaml" || (file === "" && run.name.toLowerCase() === "deploy");
}

/** The skills' own bookkeeping after a merge (`roadmap-sync.yml`), which checks nothing. */
function isRoadmapSyncRun(run: WorkflowRun): boolean {
  const file = getWorkflowFile(run);
  return file === "roadmap-sync.yml" || (file === "" && run.name.toLowerCase() === "roadmap-sync");
}

/**
 * Whether a run at a pull request's head counts as its CI: every workflow but the quality review, the deploy and the roadmap sync, as
 * watched projects name their checks `ci`, `checks` or `tests`.
 */
export function isPullRequestCiRun(run: WorkflowRun): boolean {
  return !isQualityReviewRun(run) && !isDeployRun(run) && !isRoadmapSyncRun(run);
}

/** A run's outcome from its completion and conclusion, as the overview names CI results (CT-18). */
export function toRunResult(isCompleted: boolean, conclusion: string | null): RunResult {
  if (!isCompleted) {
    return "running";
  }
  if (conclusion !== null && FAILED_CONCLUSIONS.has(conclusion)) {
    return "failed";
  }
  return conclusion !== null && PASSED_CONCLUSIONS.has(conclusion) ? "passed" : "cancelled";
}

export function summarizeRun(run: WorkflowRun): RunSummary {
  return { result: toRunResult(run.isCompleted, run.conclusion), url: run.url, at: run.updatedAt };
}

/** The newest run that matches, as a summary; null when none does. */
function findNewest(runs: readonly WorkflowRun[], matches: (run: WorkflowRun) => boolean): RunSummary | null {
  const found = [...runs].filter(matches).sort((left, right) => right.createdAt.localeCompare(left.createdAt))[0];
  return found === undefined ? null : summarizeRun(found);
}

/**
 * Whether a main-branch run counts as the branch's own CI: the `ci` workflow, or a run a push started of any workflow
 * but the quality review and the deploy (projects that run their checks as `tests`, `context-doctor`, …; #326).
 * Scheduled and dispatched runs (usage reports, releases) are not the branch's CI.
 */
export function isMainBranchCiRun(run: WorkflowRun): boolean {
  return isCiRun(run) || (run.event === "push" && isPullRequestCiRun(run));
}

function sortNewestFirst(runs: readonly WorkflowRun[]): WorkflowRun[] {
  return [...runs].sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

/**
 * The completed runs that make the main branch's CI result: the newest `ci` run when the branch has one; otherwise every
 * completed push check at the newest commit that has one (summarise them with `summarizePullRequestCi`). Empty when the
 * branch has no CI run of its own. An unfinished run says nothing about the branch yet.
 */
export function findMainBranchCiRuns(runs: readonly WorkflowRun[]): WorkflowRun[] {
  const completed = sortNewestFirst(runs.filter((run) => run.isCompleted && isMainBranchCiRun(run)));
  // A cancelled run (a newer push replaced it) says nothing: the result before it still stands.
  const ci = completed.find((run) => isCiRun(run) && toRunResult(run.isCompleted, run.conclusion) !== "cancelled") ?? completed.find(isCiRun);
  if (ci !== undefined) {
    return [ci];
  }
  const newest = completed[0];
  if (newest === undefined) {
    return [];
  }
  return completed.filter((run) => run === newest || (newest.headSha !== null && run.headSha === newest.headSha));
}

/**
 * Whether a run's jobs must be read to tell a red check from a workflow that never started: a finished, failed run
 * with an id. A failed run whose latest attempt has no job did not start (e.g. on a bot's pull request) and is no
 * red CI (#326).
 */
export function isNeverStartedCandidate(run: WorkflowRun): boolean {
  return run.id !== null && toRunResult(run.isCompleted, run.conclusion) === "failed";
}

/**
 * The CI result of a pull request's head runs: the completed runs that count as CI, the newest per workflow (a rerun
 * replaces its earlier attempt), failed if any failed, else cancelled if any was, else passed. Null when none counts.
 */
export function summarizePullRequestCi(runs: readonly WorkflowRun[]): RunSummary | null {
  const newestByWorkflow = new Map<string, WorkflowRun>();
  for (const run of runs) {
    if (!run.isCompleted || !isPullRequestCiRun(run)) {
      continue;
    }
    const workflow = getWorkflowFile(run) || run.name.toLowerCase();
    const known = newestByWorkflow.get(workflow);
    if (known === undefined || run.createdAt.localeCompare(known.createdAt) > 0) {
      newestByWorkflow.set(workflow, run);
    }
  }
  const summaries = [...newestByWorkflow.values()]
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    .map(summarizeRun);
  const newest = summaries[0];
  if (newest === undefined) {
    return null;
  }
  const at = summaries.map((summary) => summary.at).reduce((latest, value) => (value.localeCompare(latest) > 0 ? value : latest));
  const decisive = summaries.find((summary) => summary.result === "failed") ?? summaries.find((summary) => summary.result === "cancelled") ?? newest;
  return { result: decisive.result, url: decisive.url, at };
}

/** The last quality review, finished or not. */
export function findLastQualityReview(runs: readonly WorkflowRun[]): RunSummary | null {
  return findNewest(runs, isQualityReviewRun);
}

/** A check run, or a workflow job (GitHub Actions reports each job as a check run of the same name). */
export interface CheckRun {
  readonly id: number;
  readonly name: string;
  readonly isCompleted: boolean;
  readonly conclusion: string | null;
  readonly url: string | null;
  readonly startedAt: string | null;
  /** How many annotations the run has; null when the answer does not say. */
  readonly annotationsCount: number | null;
}

export interface CheckAnnotation {
  readonly title: string | null;
  readonly message: string | null;
  /** The file the annotation names; null when it names none. */
  readonly path: string | null;
}

const checkRunSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  status: z.string().nullable(),
  conclusion: z.string().nullable(),
  html_url: z.string().nullable().optional(),
  started_at: z.string().nullable().optional(),
  output: z.object({ annotations_count: z.number().int().nullable().optional() }).nullable().optional(),
});
type CheckRunAnswer = z.infer<typeof checkRunSchema>;

const checkRunsSchema = z.object({ check_runs: z.array(checkRunSchema) });
const jobsSchema = z.object({ jobs: z.array(checkRunSchema) });
const annotationsSchema = z.array(
  z.object({ title: z.string().nullable().optional(), message: z.string().nullable().optional(), path: z.string().nullable().optional() }),
);

/** Jobs and annotations read per call at most: one page. */
const PER_PAGE = 100;

function toCheckRun(answer: CheckRunAnswer): CheckRun {
  return {
    id: answer.id,
    name: answer.name,
    isCompleted: answer.status === "completed",
    conclusion: answer.conclusion,
    url: answer.html_url ?? null,
    startedAt: answer.started_at ?? null,
    annotationsCount: answer.output?.annotations_count ?? null,
  };
}

function repositoryPath(owner: string, name: string): string {
  return `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`;
}

export interface CheckRunsQuery {
  readonly owner: string;
  readonly name: string;
  /** A branch name or a commit sha. */
  readonly ref: string;
  readonly checkName: string;
}

/** The latest check runs named `checkName` on the head of `ref` (needs Checks: read on a private repository). */
export async function getCheckRuns(client: ForgeClient, query: CheckRunsQuery): Promise<ForgeRead<CheckRun[]>> {
  const path =
    `${repositoryPath(query.owner, query.name)}/commits/${encodeURIComponent(query.ref)}/check-runs` +
    `?check_name=${encodeURIComponent(query.checkName)}&filter=latest&per_page=${String(PER_PAGE)}`;
  const answer = await client.getJson(path, checkRunsSchema);
  return answer.ok ? { ok: true, value: answer.value.check_runs.map(toCheckRun) } : answer;
}

export async function getCheckRunAnnotations(client: ForgeClient, owner: string, name: string, checkRunId: number): Promise<ForgeRead<CheckAnnotation[]>> {
  const path = `${repositoryPath(owner, name)}/check-runs/${String(checkRunId)}/annotations?per_page=${String(PER_PAGE)}`;
  const answer = await client.getJson(path, annotationsSchema);
  return answer.ok
    ? { ok: true, value: answer.value.map((annotation) => ({ title: annotation.title ?? null, message: annotation.message ?? null, path: annotation.path ?? null })) }
    : answer;
}

/** The latest attempt's jobs of one workflow run (Actions: read is enough). */
export async function getRunJobs(client: ForgeClient, owner: string, name: string, runId: number): Promise<ForgeRead<CheckRun[]>> {
  const path = `${repositoryPath(owner, name)}/actions/runs/${String(runId)}/jobs?filter=latest&per_page=${String(PER_PAGE)}`;
  const answer = await client.getJson(path, jobsSchema);
  return answer.ok ? { ok: true, value: answer.value.jobs.map(toCheckRun) } : answer;
}
