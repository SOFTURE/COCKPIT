// The deploy adapter's read (FR-17): the runs of the project's deploy workflow (`.github/workflows/deploy.yml`,
// written by `softure-deploy init`) and the deployment history its release reports keep in the GitHub Releases. Both
// are forge reads (Actions and Contents read); nothing touches the project's servers. A project without the workflow,
// or whose workflow never ran, is read from the forge deployments a hosting platform writes
// (`read-platform-deploys.ts`), and shows no deploy without them. For every project the last release is compared with
// the main branch: that tells how fresh the release is (`read-unreleased.ts`) and, with the compose file at two refs,
// what waits for the next deploy (`read-waiting.ts`).
import { z } from "zod";
import type { ForgeClient, ForgeRead } from "../../forge/client.ts";
import { isOwnRun, summarizeRun } from "../../forge/runs.ts";
import type { AdapterContext, AdapterProject, AdapterRead } from "../contract.ts";
import { DEPLOY_WORKFLOW_FILE, type DeployState, type LastDeploy, type VerifyResult } from "./deploy-state.ts";
import type { DeployResult } from "./deploy-result.ts";
import type { ReleaseFreshness } from "./freshness-state.ts";
import { getMergedChanges, type MergedChanges } from "./merged-changes.ts";
import { readCompare, type Compare } from "./read-compare.ts";
import { readPlatformDeploys } from "./read-platform-deploys.ts";
import { readUnreleased } from "./read-unreleased.ts";
import { readWaiting } from "./read-waiting.ts";
import { parseDeploymentRows, type DeploymentRow } from "./release-report.ts";

/** Runs and releases read per project and scan: one short page each, newest first. */
export const DEPLOY_READ_PAGE = 20;

const PRODUCTION = "production";

const deployRunSchema = z.object({
  id: z.number().int(),
  head_branch: z.string().nullable().optional(),
  event: z.string().nullable().optional(),
  head_repository: z.object({ full_name: z.string() }).nullable().optional(),
  status: z.string().nullable(),
  conclusion: z.string().nullable(),
  // Rendered as a link on the project page: only a web address, never another scheme.
  html_url: z.url({ protocol: /^https?$/ }),
  created_at: z.string(),
  updated_at: z.string().nullable().optional(),
});
type DeployRun = z.infer<typeof deployRunSchema>;

const deployRunsSchema = z.object({ workflow_runs: z.array(deployRunSchema) });

const releasesSchema = z.array(z.object({ tag_name: z.string(), body: z.string().nullable().optional() }));
type Release = z.infer<typeof releasesSchema>[number];

interface ReportedDeployment extends DeploymentRow {
  readonly tag: string;
}

function repositoryPath(project: AdapterProject): string {
  return `/repos/${encodeURIComponent(project.owner)}/${encodeURIComponent(project.name)}`;
}

/** The newest releases; empty when they cannot be read (the runs still answer). */
async function getReleases(client: ForgeClient, project: AdapterProject): Promise<Release[]> {
  const answer = await client.getJson(`${repositoryPath(project)}/releases?per_page=${String(DEPLOY_READ_PAGE)}`, releasesSchema);
  return answer.ok ? answer.value : [];
}

/** Every deployment row of the releases. */
function getReportedDeployments(releases: readonly Release[]): ReportedDeployment[] {
  return releases.flatMap((release) => parseDeploymentRows(release.body ?? "").map((row) => ({ ...row, tag: release.tag_name })));
}

function getRunTime(run: DeployRun): string {
  return run.updated_at ?? run.created_at;
}

/**
 * The tag a run deployed when the forge names it. A run started by a published release runs on its tag. A run started
 * by hand or by a cut release (`deploy-cut-release.yml` dispatches the deploy on the new tag) names its ref, a branch or
 * a tag: only a ref that is one of the project's release tags is a version, never a branch.
 */
function getRunTag(run: DeployRun, releaseTags: ReadonlySet<string>): string | null {
  const ref = run.head_branch ?? "";
  if (ref === "") {
    return null;
  }
  return run.event === "release" || releaseTags.has(ref) ? ref : null;
}

function byNewest<T>(time: (value: T) => string): (left: T, right: T) => number {
  return (left, right) => time(right).localeCompare(time(left));
}

function getProduction(runs: readonly DeployRun[], reported: readonly ReportedDeployment[], releaseTags: ReadonlySet<string>): DeployState["production"] {
  const fromReports = reported
    .filter((row) => row.outcome === "deployed" && (row.environment === null || row.environment === PRODUCTION))
    .map((row) => ({ version: row.tag, at: row.at }));
  const reportedRunIds = new Set(reported.map((row) => row.runId));
  const fromRuns = runs
    .filter((run) => run.status === "completed" && run.conclusion === "success" && !reportedRunIds.has(run.id))
    .flatMap((run) => {
      const tag = getRunTag(run, releaseTags);
      return tag === null ? [] : [{ version: tag, at: getRunTime(run) }];
    });
  return [...fromReports, ...fromRuns].sort(byNewest((candidate) => candidate.at))[0] ?? null;
}

function toVerify(row: ReportedDeployment | undefined): VerifyResult | null {
  return row?.verify ?? null;
}

function getLastDeploy(run: DeployRun, reported: readonly ReportedDeployment[], releaseTags: ReadonlySet<string>): LastDeploy {
  const row = reported.find((candidate) => candidate.runId === run.id);
  const summary = summarizeRun({
    id: run.id,
    headSha: null,
    name: "",
    path: "",
    isCompleted: run.status === "completed",
    conclusion: run.conclusion,
    url: run.html_url,
    createdAt: run.created_at,
    updatedAt: getRunTime(run),
  });
  const result: DeployResult = summary.result;
  return {
    result,
    version: row?.tag ?? getRunTag(run, releaseTags),
    verify: result === "running" ? null : toVerify(row),
    failedStep: result === "failed" ? (row?.failedStep ?? null) : null,
    url: run.html_url,
    at: summary.at,
  };
}

/** The runs that deployed production: one whose report row names another environment (staging) is left out. */
function getProductionRuns(runs: readonly DeployRun[], reported: readonly ReportedDeployment[]): DeployRun[] {
  const elsewhere = new Set(reported.filter((row) => row.environment !== null && row.environment !== PRODUCTION).map((row) => row.runId));
  return runs.filter((run) => !elsewhere.has(run.id));
}

/**
 * Whether a merge deploys the project by itself: its deploy workflow runs on a push to the main branch and never on a
 * release. A project that does both (staging on a push, production on a release) is released by hand.
 */
function isDeployedOnMerge(runs: readonly DeployRun[], branch: string, releaseTags: ReadonlySet<string>): boolean {
  return runs.some((run) => run.event === "push" && run.head_branch === branch) && !runs.some((run) => getRunTag(run, releaseTags) !== null);
}

interface ReleaseSince {
  readonly release: Exclude<AdapterContext["latestRelease"], undefined>;
  /** The release's tag; null without one or when it is unknown. */
  readonly tag: string | null;
  readonly compare: ForgeRead<Compare>;
  readonly merged: (MergedChanges & { readonly isLowerBound: boolean }) | null;
}

/** The last release and what the main branch has that it has not. */
async function readReleaseSince({ client, project, latestRelease }: AdapterContext): Promise<ReleaseSince> {
  const release = latestRelease ?? { status: "unavailable" };
  const tag = release.status === "ok" ? (release.value?.version ?? null) : null;
  const compare: ForgeRead<Compare> = tag === null ? { ok: false, kind: "not_found" } : await readCompare(client, project, tag);
  if (!compare.ok) {
    return { release, tag, compare, merged: null };
  }
  const { ahead_by: aheadBy, commits } = compare.value;
  const merged = getMergedChanges(commits.map((entry) => ({ sha: entry.sha, message: entry.commit.message, parents: entry.parents.map((parent) => parent.sha) })));
  return { release, tag, compare, merged: { ...merged, isLowerBound: commits.length < aheadBy } };
}

type RateLimited = { readonly status: "rate_limited"; readonly retryAfterSeconds: number | null };

async function readFreshnessRelease({ client, project }: AdapterContext, since: ReleaseSince): Promise<ReleaseFreshness["release"] | RateLimited> {
  const { release, tag, compare, merged } = since;
  if (release.status !== "ok") {
    return { kind: "unknown" };
  }
  if (release.value === null || tag === null) {
    return { kind: "none" };
  }
  const unreleased = await readUnreleased({ client, project, tag, compare, merged });
  if (!unreleased.ok) {
    return { status: "rate_limited", retryAfterSeconds: unreleased.retryAfterSeconds };
  }
  const { publishedAt } = release.value;
  return { kind: "published", tag, publishedAt: publishedAt === "" ? null : publishedAt, unreleased: unreleased.value };
}

/** A deploy state without the facts about the release, and how the project deploys. */
interface DeploySource {
  readonly state: DeployState;
  readonly autoDeploy: boolean;
  readonly lastDeploy: ReleaseFreshness["lastDeploy"];
}

const NO_DEPLOY_SOURCE: DeploySource = { state: { production: null, last: null, waiting: null }, autoDeploy: false, lastDeploy: null };

/** Adds how fresh the release is to what is known of the project's deploys. */
async function toDeployRead(context: AdapterContext, source: DeploySource, since: ReleaseSince): Promise<AdapterRead<DeployState>> {
  const release = await readFreshnessRelease(context, since);
  if ("status" in release) {
    return release;
  }
  return { status: "value", value: { ...source.state, freshness: { autoDeploy: source.autoDeploy, lastDeploy: source.lastDeploy, release } } };
}

/** A project without a deploy workflow, or whose workflow never ran: what a hosting platform deployed, if any. */
async function readWithoutWorkflow(context: AdapterContext): Promise<AdapterRead<DeployState>> {
  const platform = await readPlatformDeploys(context.client, context.project);
  if (platform.status === "unknown" || platform.status === "rate_limited") {
    return platform;
  }
  const since = await readReleaseSince(context);
  if (!since.compare.ok && since.compare.kind === "rate_limited") {
    return { status: "rate_limited", retryAfterSeconds: since.compare.retryAfterSeconds };
  }
  if (platform.status === "absent") {
    return toDeployRead(context, NO_DEPLOY_SOURCE, since);
  }
  const { last } = platform.value;
  return toDeployRead(context, { state: platform.value, autoDeploy: true, lastDeploy: last === null ? null : { result: last.result, at: last.at } }, since);
}

export async function readDeploy(context: AdapterContext): Promise<AdapterRead<DeployState>> {
  const { client, project } = context;
  const runs = await client.getJson(
    `${repositoryPath(project)}/actions/workflows/${DEPLOY_WORKFLOW_FILE}/runs?per_page=${String(DEPLOY_READ_PAGE)}`,
    deployRunsSchema,
  );
  if (!runs.ok) {
    if (runs.kind === "not_found") {
      return readWithoutWorkflow(context);
    }
    if (runs.kind === "rate_limited") {
      return { status: "rate_limited", retryAfterSeconds: runs.retryAfterSeconds };
    }
    return { status: "unknown", reason: runs.kind === "invalid_answer" ? "runs_invalid" : "runs_unreadable" };
  }
  const newest = runs.value.workflow_runs.filter((run) => isOwnRun(run, `${project.owner}/${project.name}`)).sort(byNewest((run) => run.created_at));
  const last = newest[0];
  if (last === undefined) {
    return readWithoutWorkflow(context);
  }
  const releases = await getReleases(client, project);
  const reported = getReportedDeployments(releases);
  const releaseTags = new Set(releases.map((release) => release.tag_name));
  const production = getProduction(newest, reported, releaseTags);
  const since = await readReleaseSince(context);
  if (!since.compare.ok && since.compare.kind === "rate_limited") {
    return { status: "rate_limited", retryAfterSeconds: since.compare.retryAfterSeconds };
  }
  const waiting = await readWaiting({ client, project, releaseTag: since.tag, compare: since.compare, merged: since.merged, productionTag: production?.version ?? null });
  if (!waiting.ok) {
    return { status: "rate_limited", retryAfterSeconds: waiting.retryAfterSeconds };
  }
  const productionRun = getProductionRuns(newest, reported)[0];
  const lastProduction = productionRun === undefined ? null : getLastDeploy(productionRun, reported, releaseTags);
  const source: DeploySource = {
    state: { production, last: getLastDeploy(last, reported, releaseTags), waiting: waiting.value },
    autoDeploy: isDeployedOnMerge(newest, project.branch, releaseTags),
    lastDeploy: lastProduction === null ? null : { result: lastProduction.result, at: lastProduction.at },
  };
  return toDeployRead(context, source, since);
}
