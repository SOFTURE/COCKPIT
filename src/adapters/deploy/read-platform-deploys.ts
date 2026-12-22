// The deploy state of a project a hosting platform deploys through its git integration (no deploy workflow): the
// forge deployments the platform writes (environment `Production`, statuses with links to the platform). The
// deployment live in production is the newest production deployment whose newest status is a success; the last
// deploy is the newest production deployment, whatever its state. Forge reads only (Deployments read); a token without
// that permission, or a project without deployments, shows nothing. A rollback made only in the platform's own
// dashboard writes nothing to the forge and is not seen.
import { z } from "zod";
import type { ForgeClient, ForgeRead } from "../../forge/client.ts";
import type { AdapterProject, AdapterRead } from "../contract.ts";
import type { DeployResult, DeployState } from "./deploy-state.ts";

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

const PRODUCTION_ENVIRONMENT = /^production\b/i;

const deploymentsSchema = z.array(
  z.object({
    id: z.number().int(),
    sha: z.string().min(1),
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

function toUnreadable(answer: Exclude<ForgeRead<unknown>, { ok: true }>): AdapterRead<DeployState> {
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

export async function readPlatformDeploys(client: ForgeClient, project: AdapterProject): Promise<AdapterRead<DeployState>> {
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
  const production = deployments.value
    .filter(isProduction)
    .sort((left, right) => right.created_at.localeCompare(left.created_at))
    .slice(0, PLATFORM_STATUS_READS);
  const read: ReadDeployment[] = [];
  for (const deployment of production) {
    // One at a time, newest first: the read stops at the live deployment.
    const status = await readNewestStatus(client, base, deployment);
    if (!status.ok) {
      return toUnreadable(status);
    }
    read.push({ deployment, status: status.value });
    if (status.value?.state === "success") {
      break;
    }
  }
  const newest = read[0];
  if (newest === undefined) {
    return { status: "absent" };
  }
  const live = read.find((entry) => entry.status?.state === "success") ?? null;
  const state = toState(newest, live);
  if (state === null) {
    return { status: "unknown", reason: "deployments_invalid" };
  }
  return { status: "value", value: state };
}
