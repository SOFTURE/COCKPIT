// The deploys of a project without a deploy workflow, from the forge deployments of its production environment. Two
// kinds of writers record them:
// - a hosting platform, through its git integration: it deploys every merge, and its statuses link to the platform. The
//   deployment live in production is the newest one whose newest status is a success; the last deploy is the newest
//   one, whatever its state;
// - GitHub Actions, for each job that declares the environment: a project released from a workflow file of its own. These
//   answer as runs, read like those of the deploy workflow. A job can also declare the environment only to read its
//   secrets, so in a project with releases only a deployment of a release tag counts.
// Forge reads only (Deployments read); a token without that permission, or a project without deployments, shows
// nothing. A rollback made only in the platform's own dashboard writes nothing to the forge and is not seen.
import { z } from "zod";
import type { ForgeClient, ForgeRead } from "../../forge/client.ts";
import type { AdapterProject, AdapterRead } from "../contract.ts";
import type { DeployRun } from "./deploy-run.ts";
import type { DeployResult, DeployState } from "./deploy-state.ts";
import { getReleases, type Release } from "./read-releases.ts";

/** Deployments read per project and scan: one page, newest first. */
export const PLATFORM_DEPLOYMENTS_PAGE = 100;

/** Status reads per project and scan: the newest production deployments, stopping at the first success. */
export const PLATFORM_STATUS_READS = 5;

const SHORT_COMMIT_LENGTH = 7;

/** The bots of well-known platforms, by forge login (without `[bot]`), with the name the pages show. */
const PLATFORM_NAMES: Readonly<Record<string, string>> = {
  vercel: "Vercel",
  netlify: "Netlify",
  "cloudflare-workers-and-pages": "Cloudflare Pages",
  render: "Render",
};

/** Who the forge names as the creator of a deployment a workflow job wrote. */
const ACTIONS_LOGIN = "github-actions[bot]";

const PRODUCTION_ENVIRONMENT = /^production\b/i;

const deploymentsSchema = z.array(
  z.object({
    id: z.number().int(),
    sha: z.string().min(1),
    ref: z.string().nullable().optional(),
    environment: z.string(),
    production_environment: z.boolean().optional(),
    creator: z.object({ login: z.string() }).nullable().optional(),
    created_at: z.string().min(1),
  }),
);
type Deployment = z.infer<typeof deploymentsSchema>[number];

// Rendered as links on the pages: only a web address, never another scheme.
const webUrl = z.url({ protocol: /^https?$/ });
const optionalWebUrl = z.union([webUrl, z.literal("")]).nullable().optional();

const statusesSchema = z.array(
  z.object({
    state: z.string(),
    environment_url: optionalWebUrl,
    log_url: optionalWebUrl,
    target_url: optionalWebUrl,
    created_at: z.string().min(1),
  }),
);
type DeploymentStatus = z.infer<typeof statusesSchema>[number];

interface ReadDeployment {
  readonly deployment: Deployment;
  readonly status: DeploymentStatus | null;
}

const FAILED_STATES: ReadonlySet<string> = new Set(["failure", "error"]);
const PASSED_STATES: ReadonlySet<string> = new Set(["success", "inactive"]);

function isProduction(deployment: Deployment): boolean {
  return deployment.production_environment === true || PRODUCTION_ENVIRONMENT.test(deployment.environment.trim());
}

function isWrittenByActions(deployment: Deployment): boolean {
  return deployment.creator?.login === ACTIONS_LOGIN;
}

function getResult(status: DeploymentStatus | null): DeployResult {
  if (status === null) {
    return "running";
  }
  if (PASSED_STATES.has(status.state)) {
    return "passed";
  }
  return FAILED_STATES.has(status.state) ? "failed" : "running";
}

function toLink(value: string | null | undefined): string | null {
  return value === undefined || value === null || value === "" ? null : value;
}

/** The platform's page of the deployment (its log), else the deployed site. */
function getDeploymentUrl(status: DeploymentStatus | null): string | null {
  if (status === null) {
    return null;
  }
  return toLink(status.log_url) ?? toLink(status.target_url) ?? toLink(status.environment_url);
}

/** The platform's name from the bot that wrote the deployment; null when no bot is named (the pages name it). */
export function getPlatformName(login: string | null | undefined): string | null {
  const bot = (login ?? "").replace(/\[bot\]$/, "").trim();
  if (bot === "") {
    return null;
  }
  const known = bot.toLowerCase();
  return Object.hasOwn(PLATFORM_NAMES, known) ? (PLATFORM_NAMES[known] ?? bot) : bot;
}

function toVersion(deployment: Deployment): string {
  return deployment.sha.slice(0, SHORT_COMMIT_LENGTH);
}

type StatusRead = ForgeRead<DeploymentStatus | null>;

async function readNewestStatus(client: ForgeClient, base: string, deployment: Deployment): Promise<StatusRead> {
  const answer = await client.getJson(`${base}/deployments/${String(deployment.id)}/statuses?per_page=1`, statusesSchema);
  return answer.ok ? { ok: true, value: answer.value[0] ?? null } : answer;
}

type Unreadable = Exclude<AdapterRead<DeployState>, { readonly status: "value" }>;

/** What the deployments tell: a hosting platform's state, or the workflow runs behind them, newest first. */
export type PlatformDeploysRead =
  | AdapterRead<DeployState>
  | { readonly status: "runs"; readonly runs: readonly [DeployRun, ...DeployRun[]]; readonly releases: readonly Release[] };

function toUnreadable(answer: Exclude<ForgeRead<unknown>, { ok: true }>): Unreadable {
  if (answer.kind === "rate_limited") {
    return { status: "rate_limited", retryAfterSeconds: answer.retryAfterSeconds };
  }
  if (answer.kind === "not_found" || answer.kind === "refused" || answer.kind === "unauthorized") {
    // No deployments API for this repository, or a token without Deployments read: nothing extra, as before.
    return { status: "absent" };
  }
  return { status: "unknown", reason: answer.kind === "invalid_answer" ? "deployments_invalid" : "deployments_unreadable" };
}

function toState(newest: ReadDeployment, live: ReadDeployment | null): DeployState | null {
  const url = getDeploymentUrl(newest.status);
  if (url === null) {
    return null;
  }
  const result = getResult(newest.status);
  const at = newest.status?.created_at ?? newest.deployment.created_at;
  const liveStatus = live?.status ?? null;
  return {
    production: live === null || liveStatus === null ? null : { version: toVersion(live.deployment), at: liveStatus.created_at },
    last: { result, version: toVersion(newest.deployment), verify: null, failedStep: null, url, at },
    waiting: null,
    platform: {
      name: getPlatformName((live ?? newest).deployment.creator?.login),
      siteUrl: liveStatus === null ? null : toLink(liveStatus.environment_url),
    },
  };
}

const RUN_CONCLUSIONS: Readonly<Record<DeployResult, string | null>> = { passed: "success", failed: "failure", cancelled: "cancelled", running: null };

/** The run behind a deployment a workflow job wrote; null while its status does not link to it yet. */
function toRun({ deployment, status }: ReadDeployment): DeployRun | null {
  const url = getDeploymentUrl(status);
  if (url === null) {
    return null;
  }
  const conclusion = RUN_CONCLUSIONS[getResult(status)];
  const runId = /\/actions\/runs\/(\d+)/.exec(url)?.[1];
  return {
    id: runId === undefined ? deployment.id : Number(runId),
    head_branch: deployment.ref ?? null,
    event: "deployment",
    status: conclusion === null ? "in_progress" : "completed",
    conclusion,
    html_url: url,
    created_at: deployment.created_at,
    updated_at: status?.created_at ?? null,
  };
}

type StatusesRead = { readonly ok: true; readonly read: readonly ReadDeployment[] } | { readonly ok: false; readonly answer: Unreadable };

/** The newest deployments with their newest status, down to the one live in production. */
async function readStatuses(client: ForgeClient, base: string, deployments: readonly Deployment[]): Promise<StatusesRead> {
  const read: ReadDeployment[] = [];
  for (const deployment of deployments.slice(0, PLATFORM_STATUS_READS)) {
    // One at a time, newest first: the read stops at the live deployment.
    const status = await readNewestStatus(client, base, deployment);
    if (!status.ok) {
      return { ok: false, answer: toUnreadable(status) };
    }
    read.push({ deployment, status: status.value });
    if (status.value?.state === "success") {
      break;
    }
  }
  return { ok: true, read };
}

/** The Actions deployments that deployed the project: of a release tag, or any of them in a project without a release. */
function getActionsDeploys(deployments: readonly Deployment[], releases: readonly Release[]): readonly Deployment[] {
  const written = deployments.filter(isWrittenByActions);
  if (releases.length === 0) {
    return written;
  }
  const tags = new Set(releases.map((release) => release.tag_name));
  return written.filter((deployment) => tags.has(deployment.ref ?? ""));
}

export async function readPlatformDeploys(client: ForgeClient, project: AdapterProject): Promise<PlatformDeploysRead> {
  const base = `/repos/${encodeURIComponent(project.owner)}/${encodeURIComponent(project.name)}`;
  const page = `${base}/deployments?per_page=${String(PLATFORM_DEPLOYMENTS_PAGE)}`;
  let deployments = await client.getJson(page, deploymentsSchema);
  if (deployments.ok && deployments.value.length === PLATFORM_DEPLOYMENTS_PAGE && !deployments.value.some(isProduction)) {
    // A platform writes a preview per push: a whole page of them hides the production deployment behind it.
    deployments = await client.getJson(`${page}&environment=Production`, deploymentsSchema);
  }
  if (!deployments.ok) {
    return toUnreadable(deployments);
  }
  const production = deployments.value.filter(isProduction).sort((left, right) => right.created_at.localeCompare(left.created_at));
  const hosted = production.filter((deployment) => !isWrittenByActions(deployment));
  // The releases tell a deploy from a job that only reads secrets; a site only a platform deploys needs no such read.
  const releases = hosted.length === production.length ? [] : await getReleases(client, project);
  const released = getActionsDeploys(production, releases);
  // On a hosted site a workflow deploys only what it released after the platform's last deployment.
  const isDeployedByActions =
    released[0] !== undefined && (hosted[0] === undefined || (releases.length > 0 && released[0].created_at > hosted[0].created_at));
  const statuses = await readStatuses(client, base, isDeployedByActions ? released : hosted);
  if (!statuses.ok) {
    return statuses.answer;
  }
  const { read } = statuses;
  const newest = read[0];
  if (newest === undefined) {
    return { status: "absent" };
  }
  if (isDeployedByActions) {
    const [last, ...older] = read.map(toRun).filter((run) => run !== null);
    return last === undefined ? { status: "unknown", reason: "deployments_invalid" } : { status: "runs", runs: [last, ...older], releases };
  }
  const live = read.find((entry) => entry.status?.state === "success") ?? null;
  const state = toState(newest, live);
  return state === null ? { status: "unknown", reason: "deployments_invalid" } : { status: "value", value: state };
}
