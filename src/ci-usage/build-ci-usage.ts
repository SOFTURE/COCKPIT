// What CI cost this month for all watched projects together, against the budget (FR-18), from the stored minutes. Cost is
// counted in pools, as it is billed: one per GitHub account and one for Ubicloud. A pool costs what its jobs cost at list
// price less what its plan includes, never below zero, and its projects and workflows share it in proportion. The Ubicloud
// pool takes the provider's own invoice when it could be read.
import type { CrossedThreshold, StoredInvoice } from "../../modules/ci-usage/budget.ts";
import type { CiProvider, Coverage, CoverageStatus, WorkflowMinutes } from "../../modules/ci-usage/usage.ts";
import { getThresholds, type CiUsageSettings } from "./ci-usage-settings.ts";
import { getBillingMonth } from "./month.ts";

/** Ubicloud bills the machine's life, about 17% more than the jobs' own minutes. */
export const UBICLOUD_OVERHEAD = 1.17;
/** Ubicloud's free runner credit per month. */
export const UBICLOUD_CREDIT_USD = 2.5;
/** The workflows listed as the most expensive. */
export const TOP_WORKFLOW_COUNT = 10;
/** Before a full day has passed, the pace of a month says nothing. */
const MIN_FORECAST_MS = 24 * 60 * 60_000;
/** Workflows whose GitHub-hosted minutes are free in private repositories too. */
const FREE_WORKFLOW_PREFIXES = ["dynamic/dependabot/", "dynamic/pages/"];

const UBICLOUD_POOL = "ubicloud";

export interface CiProjectCost {
  readonly project: string;
  readonly minutes: number;
  readonly usd: number;
  /** How the last read ended; `not_read` before the first one. */
  readonly coverage: CoverageStatus | "not_read";
}

export interface CiWorkflowCost {
  readonly project: string;
  readonly workflow: string;
  readonly path: string;
  readonly minutes: number;
  readonly usd: number;
}

export interface CiUsage {
  /** `YYYY-MM`, in UTC. */
  readonly month: string;
  /** When the jobs were last read; null before the first read. */
  readonly readAt: Date | null;
  readonly budgetUsd: number;
  readonly spentUsd: number;
  /** Below zero past the budget. */
  readonly remainingUsd: number;
  /** The whole month at today's pace; null in its first day. */
  readonly forecastUsd: number | null;
  readonly minutes: number;
  readonly minutesByProvider: Readonly<Record<CiProvider, number>>;
  readonly thresholds: readonly { readonly usd: number; readonly crossedAt: Date | null }[];
  /** Where the Ubicloud cost comes from, and why not from its invoice when that was asked and failed. */
  readonly ubicloud: { readonly source: "invoice" | "estimate"; readonly invoiceFailure: string | null };
  /** Billed by Ubicloud while no watched project ran a job there. */
  readonly unassignedUsd: number;
  /** Most expensive first. */
  readonly projects: readonly CiProjectCost[];
  readonly workflows: readonly CiWorkflowCost[];
  /** Projects whose month is not fully read: the cost is at least what is shown. */
  readonly incompleteProjects: readonly string[];
}

export interface BuildCiUsageInput {
  readonly projects: readonly { readonly key: string; readonly fullName: string }[];
  readonly minutes: readonly WorkflowMinutes[];
  readonly coverage: readonly Coverage[];
  readonly invoice: StoredInvoice | null;
  readonly crossed: readonly CrossedThreshold[];
  readonly settings: CiUsageSettings;
  readonly now: Date;
}

interface Pool {
  /** The use at list price, before what the plan includes. */
  grossUsd: number;
  includedUsd: number;
}

interface Line extends WorkflowMinutes {
  readonly project: string;
  readonly pool: string | null;
  readonly grossUsd: number;
}

function roundUsd(usd: number): number {
  return Math.round(usd * 100) / 100;
}

function getPoolCost(pool: Pool, scale = 1): number {
  return Math.max(0, pool.grossUsd * scale - pool.includedUsd);
}

function sumBy<T>(items: readonly T[], read: (item: T) => number): number {
  return items.reduce((sum, item) => sum + read(item), 0);
}

function toLine(row: WorkflowMinutes, project: string, isPrivate: boolean | null): Line {
  const listUsd = row.minutes * (row.usdPerMinute ?? 0);
  if (row.provider === "ubicloud") {
    return { ...row, project, pool: UBICLOUD_POOL, grossUsd: listUsd * UBICLOUD_OVERHEAD };
  }
  const isFree = isPrivate === false || FREE_WORKFLOW_PREFIXES.some((prefix) => row.workflowPath.startsWith(prefix));
  if (row.provider === "self-hosted" || isFree) {
    return { ...row, project, pool: null, grossUsd: 0 };
  }
  // The allowance belongs to the account that owns the repository.
  return { ...row, project, pool: `github:${row.key.split("/")[0] ?? ""}`, grossUsd: listUsd };
}

function buildPools(lines: readonly Line[], { invoice, settings }: BuildCiUsageInput): Map<string, Pool> {
  const pools = new Map<string, Pool>();
  for (const line of lines) {
    if (line.pool !== null) {
      const pool = pools.get(line.pool) ?? { grossUsd: 0, includedUsd: line.pool === UBICLOUD_POOL ? UBICLOUD_CREDIT_USD : settings.githubIncludedUsd };
      pool.grossUsd += line.grossUsd;
      pools.set(line.pool, pool);
    }
  }
  if (invoice?.kind === "read") {
    // What the invoice takes off now; a month that has not used its credit up yet has the rest of it ahead.
    pools.set(UBICLOUD_POOL, { grossUsd: invoice.grossUsd, includedUsd: Math.max(UBICLOUD_CREDIT_USD, invoice.grossUsd - invoice.netUsd) });
  }
  return pools;
}

/** The dollars a line costs: its share of its pool's cost. */
function createLinePricer(lines: readonly Line[], pools: ReadonlyMap<string, Pool>): (line: Line) => number {
  const listed = new Map<string, number>();
  for (const line of lines) {
    if (line.pool !== null) {
      listed.set(line.pool, (listed.get(line.pool) ?? 0) + line.grossUsd);
    }
  }
  return (line) => {
    const pool = line.pool === null ? undefined : pools.get(line.pool);
    const total = line.pool === null ? 0 : (listed.get(line.pool) ?? 0);
    return pool === undefined || total === 0 ? 0 : (line.grossUsd / total) * getPoolCost(pool);
  };
}

function groupLines(lines: readonly Line[], getKey: (line: Line) => string): Line[][] {
  const groups = new Map<string, Line[]>();
  for (const line of lines) {
    groups.set(getKey(line), [...(groups.get(getKey(line)) ?? []), line]);
  }
  return [...groups.values()];
}

function byCost(a: { usd: number; minutes: number; project: string }, b: { usd: number; minutes: number; project: string }): number {
  return b.usd - a.usd || b.minutes - a.minutes || a.project.localeCompare(b.project);
}

function getForecast(pools: ReadonlyMap<string, Pool>, readAt: Date | null, now: Date): number | null {
  const month = getBillingMonth(now);
  const elapsed = (readAt ?? month.start).getTime() - month.start.getTime();
  if (elapsed < MIN_FORECAST_MS) {
    return null;
  }
  const scale = (month.end.getTime() - month.start.getTime()) / elapsed;
  return roundUsd(sumBy([...pools.values()], (pool) => getPoolCost(pool, scale)));
}

export function buildCiUsage(input: BuildCiUsageInput): CiUsage {
  const { projects, coverage, invoice, settings, now } = input;
  const coverageByKey = new Map(coverage.map((entry) => [entry.key, entry]));
  const names = new Map(projects.map((project) => [project.key, project.fullName]));
  const lines = input.minutes.flatMap((row) => {
    const name = names.get(row.key);
    return name === undefined ? [] : [toLine(row, name, coverageByKey.get(row.key)?.isPrivate ?? null)];
  });
  const pools = buildPools(lines, input);
  const getUsd = createLinePricer(lines, pools);
  const spentUsd = roundUsd(sumBy([...pools.values()], (pool) => getPoolCost(pool)));
  // A project that could not be read says nothing about how fresh the cost is.
  const readAt = coverage
    .filter((entry) => entry.status === "ok" || entry.status === "partial")
    .reduce<Date | null>((newest, entry) => (newest === null || entry.readAt > newest ? entry.readAt : newest), null);
  const projectCosts = projects.map((project) => {
    const own = lines.filter((line) => line.key === project.key);
    return { project: project.fullName, minutes: sumBy(own, (line) => line.minutes), usd: roundUsd(sumBy(own, getUsd)), coverage: coverageByKey.get(project.key)?.status ?? ("not_read" as const) };
  });
  const workflows = groupLines(lines, (line) => `${line.key} ${line.workflowPath}`).flatMap((own) => {
    const [first] = own;
    return first === undefined
      ? []
      : [{ project: first.project, workflow: first.workflowName || first.workflowPath, path: first.workflowPath, minutes: sumBy(own, (line) => line.minutes), usd: roundUsd(sumBy(own, getUsd)) }];
  });
  const ubicloudPool = pools.get(UBICLOUD_POOL);
  const hasUbicloudJobs = lines.some((line) => line.pool === UBICLOUD_POOL);
  const minutesOf = (provider: CiProvider): number => sumBy(lines.filter((line) => line.provider === provider), (line) => line.minutes);
  return {
    month: getBillingMonth(now).key,
    readAt,
    budgetUsd: settings.budgetUsd,
    spentUsd,
    remainingUsd: roundUsd(settings.budgetUsd - spentUsd),
    forecastUsd: getForecast(pools, readAt, now),
    minutes: sumBy(lines, (line) => line.minutes),
    minutesByProvider: { "github-hosted": minutesOf("github-hosted"), ubicloud: minutesOf("ubicloud"), "self-hosted": minutesOf("self-hosted") },
    thresholds: getThresholds(settings.budgetUsd).map((usd) => ({ usd, crossedAt: input.crossed.find((threshold) => threshold.usd === usd)?.crossedAt ?? null })),
    ubicloud: { source: invoice?.kind === "read" ? "invoice" : "estimate", invoiceFailure: invoice?.kind === "failed" ? invoice.reason : null },
    unassignedUsd: ubicloudPool === undefined || hasUbicloudJobs ? 0 : roundUsd(getPoolCost(ubicloudPool)),
    projects: projectCosts.sort(byCost),
    workflows: workflows.sort(byCost).slice(0, TOP_WORKFLOW_COUNT),
    incompleteProjects: projectCosts.filter((project) => project.coverage !== "ok").map((project) => project.project),
  };
}
