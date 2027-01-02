// One CI usage pass (FR-18): every watched project's new finished runs are read and stored, the Ubicloud invoice is asked
// when its access is configured, and each budget threshold the month's cost passed is recorded once. It only reads and
// signals: no workflow or runner is ever stopped. A pass lists the runs created in the last two days; once a day, or after
// a pass left a gap, the last 31, since an older run can be rerun for 30 days and then costs this month.
import { ok, type Clock, type FetchFunction, type Result } from "@softure-ai/core";
import { createLogger } from "@softure-ai/observability";
import type { Queryable } from "@softure-ai/db";
import { z } from "zod";
import { deleteInvoice, findCrossedThresholds, findInvoice, recordInvoice, recordThresholds } from "../../modules/ci-usage/budget.ts";
import { deleteRunsBefore, findCoverage, findReadRuns, recordCoverage, recordRuns, sumWorkflowMinutes, type Coverage, type CoverageStatus, type ReadRun } from "../../modules/ci-usage/usage.ts";
import { findRepositories, type WatchedRepository } from "../../modules/projects/queries.ts";
import type { ForgeClient, ForgeReadFailure } from "../forge/client.ts";
import { parseRepositoryName } from "../forge/repository-name.ts";
import { buildCiUsage, type CiUsage } from "./build-ci-usage.ts";
import type { CiUsageSettings } from "./ci-usage-settings.ts";
import { getBillingMonth } from "./month.ts";
import { readUbicloudInvoice, type UbicloudAccess } from "./read-ubicloud-invoice.ts";
import { getBilledJobs, listFinishedRuns, type FinishedRun } from "./read-workflow-jobs.ts";

const HOUR_MS = 60 * 60_000;
const DAY_MS = 24 * HOUR_MS;
const RECENT_WINDOW_MS = 2 * DAY_MS;
const SWEEP_WINDOW_MS = 31 * DAY_MS;
const SWEEP_EVERY_MS = DAY_MS;
/** Below this many forge requests left the pass stops; the scan and the owner's actions need the rest (NFR-2). */
export const MIN_CI_USAGE_BUDGET = 1_000;
/** Runs whose jobs one pass reads at most; the next pass goes on. */
export const MAX_RUNS_PER_PASS = 600;
/** Runs read at the same time. */
const CONCURRENCY = 8;

const privacySchema = z.object({ private: z.boolean().optional() });
const logger = createLogger("ci-usage");

export interface MeasureCiUsageOptions {
  readonly db: Queryable;
  readonly client: ForgeClient;
  readonly clock: Clock;
  readonly settings: CiUsageSettings;
  /** Null while no access is configured: the cost is estimated. */
  readonly ubicloud: UbicloudAccess | null;
  /** Replaces the network for the invoice in tests. */
  readonly fetch?: FetchFunction;
}

interface Pass extends MeasureCiUsageOptions {
  runsLeft: number;
  /** Set once the forge asks for patience: the remaining projects wait for the next pass. */
  isStopped: boolean;
}

function toCoverageStatus(failure: ForgeReadFailure): CoverageStatus {
  return failure.kind === "refused" || failure.kind === "unauthorized" || failure.kind === "not_found" ? "not_readable" : "unavailable";
}

function hasBudget(pass: Pass): boolean {
  const { remaining } = pass.client.getBudget();
  return !pass.isStopped && pass.runsLeft > 0 && (remaining === null || remaining >= MIN_CI_USAGE_BUDGET);
}

/** Reads and stores the jobs of `runs`, a batch at a time so a stop keeps what was read; answers whether all were read. */
async function readRuns(pass: Pass, repository: WatchedRepository, target: { owner: string; name: string }, runs: readonly FinishedRun[]): Promise<Result<boolean>> {
  let isComplete = true;
  for (let start = 0; start < runs.length; start += CONCURRENCY) {
    if (!hasBudget(pass)) {
      return ok(false);
    }
    const batch = runs.slice(start, start + CONCURRENCY);
    pass.runsLeft -= batch.length;
    const answers = await Promise.all(batch.map(async (run) => ({ run, jobs: await getBilledJobs(pass.client, target, run) })));
    const read: ReadRun[] = [];
    for (const { run, jobs } of answers) {
      if (jobs.ok) {
        read.push({ id: run.id, updatedAt: run.updatedAt, jobs: jobs.value });
      } else {
        isComplete = false;
        pass.isStopped ||= jobs.kind === "rate_limited";
      }
    }
    const recorded = await recordRuns(pass.db, repository.key, read);
    if (!recorded.ok) {
      return recorded;
    }
  }
  return ok(isComplete);
}

async function measureProject(pass: Pass, repository: WatchedRepository, previous: Coverage | undefined): Promise<Result<undefined>> {
  const name = parseRepositoryName(repository.fullName);
  if (!name.ok) {
    return ok();
  }
  const target = { owner: name.value.owner, name: name.value.name };
  const now = pass.clock.now();
  const month = getBillingMonth(now);
  const isSweep = previous?.sweptAt == null || now.getTime() - previous.sweptAt.getTime() >= SWEEP_EVERY_MS;
  let isPrivate = previous?.isPrivate ?? null;
  const finish = (status: CoverageStatus, sweptAt: Date | null) => recordCoverage(pass.db, { key: repository.key, status, isPrivate, sweptAt, readAt: now });

  if (isSweep) {
    const details = await pass.client.getJson(`/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.name)}`, privacySchema);
    if (!details.ok) {
      pass.isStopped ||= details.kind === "rate_limited";
      return finish(toCoverageStatus(details), null);
    }
    isPrivate = details.value.private ?? isPrivate;
  }
  const from = new Date(now.getTime() - (isSweep ? SWEEP_WINDOW_MS : RECENT_WINDOW_MS));
  const listed = await listFinishedRuns(pass.client, target, { from, to: now });
  if (!listed.ok) {
    pass.isStopped ||= listed.kind === "rate_limited";
    return finish(toCoverageStatus(listed), null);
  }
  const known = await findReadRuns(pass.db, repository.key);
  if (!known.ok) {
    return known;
  }
  // A run that last changed before this month cost nothing in it.
  const runs = listed.value.runs.filter((run) => {
    const updatedAt = Date.parse(run.updatedAt);
    return updatedAt >= month.start.getTime() && known.value.get(run.id) !== updatedAt;
  });
  const read = await readRuns(pass, repository, target, runs);
  if (!read.ok) {
    return read;
  }
  const isComplete = read.value && listed.value.isComplete;
  const sweptAt = isSweep ? now : (previous?.sweptAt ?? null);
  return finish(isComplete ? "ok" : "partial", isComplete ? sweptAt : null);
}

/** Projects never read first, then the ones read longest ago, so a pass that stops early leaves no project behind for good. */
function orderByAge(repositories: readonly WatchedRepository[], coverage: ReadonlyMap<string, Coverage>): WatchedRepository[] {
  const readAt = (repository: WatchedRepository): number => coverage.get(repository.key)?.readAt.getTime() ?? 0;
  return [...repositories].sort((a, b) => readAt(a) - readAt(b));
}

async function refreshInvoice({ db, clock, ubicloud, fetch }: MeasureCiUsageOptions): Promise<Result<undefined>> {
  const now = clock.now();
  const month = getBillingMonth(now).key;
  if (ubicloud === null) {
    return deleteInvoice(db, month);
  }
  const invoice = await readUbicloudInvoice({ access: ubicloud, now, fetch });
  if (invoice.kind === "failed") {
    logger.warn("ubicloud invoice not read, the cost is estimated", { reason: invoice.reason });
  }
  return recordInvoice(db, { month, invoice, readAt: now });
}

export interface ReadCiUsageOptions {
  readonly db: Queryable;
  readonly settings: CiUsageSettings;
  readonly now: Date;
}

/** The month's usage from what the passes stored; the database only. */
export async function readCiUsage({ db, settings, now }: ReadCiUsageOptions): Promise<Result<CiUsage>> {
  const month = getBillingMonth(now);
  const [repositories, minutes, coverage, invoice, crossed] = await Promise.all([
    findRepositories(db),
    sumWorkflowMinutes(db, month),
    findCoverage(db),
    findInvoice(db, month.key),
    findCrossedThresholds(db, month.key),
  ]);
  if (!repositories.ok) return repositories;
  if (!minutes.ok) return minutes;
  if (!coverage.ok) return coverage;
  if (!invoice.ok) return invoice;
  if (!crossed.ok) return crossed;
  return ok(
    buildCiUsage({
      projects: repositories.value.map(({ key, fullName }) => ({ key, fullName })),
      minutes: minutes.value,
      coverage: coverage.value,
      invoice: invoice.value,
      crossed: crossed.value,
      settings,
      now,
    }),
  );
}

async function signalThresholds({ db, clock, settings }: MeasureCiUsageOptions): Promise<Result<CiUsage>> {
  const now = clock.now();
  const usage = await readCiUsage({ db, settings, now });
  if (!usage.ok) {
    return usage;
  }
  const passed = usage.value.thresholds.filter((threshold) => usage.value.spentUsd >= threshold.usd).map((threshold) => threshold.usd);
  const recorded = await recordThresholds(db, { month: usage.value.month, budgetUsd: settings.budgetUsd, thresholdsUsd: passed, crossedAt: now });
  if (!recorded.ok) {
    return recorded;
  }
  for (const threshold of recorded.value) {
    logger.warn("ci budget threshold passed", { month: usage.value.month, threshold_usd: threshold, budget_usd: settings.budgetUsd, spent_usd: usage.value.spentUsd });
  }
  return usage;
}

export async function measureCiUsage(options: MeasureCiUsageOptions): Promise<Result<undefined>> {
  const { db, clock } = options;
  const [repositories, coverage] = [await findRepositories(db), await findCoverage(db)];
  if (!repositories.ok) return repositories;
  if (!coverage.ok) return coverage;
  const pruned = await deleteRunsBefore(db, getBillingMonth(clock.now()).start);
  if (!pruned.ok) return pruned;
  const coverageByKey = new Map(coverage.value.map((entry) => [entry.key, entry]));
  const pass: Pass = { ...options, runsLeft: MAX_RUNS_PER_PASS, isStopped: false };
  for (const repository of orderByAge(repositories.value, coverageByKey)) {
    if (!hasBudget(pass)) {
      logger.warn("ci usage pass stopped early, the next one goes on", { rate_remaining: pass.client.getBudget().remaining ?? undefined });
      break;
    }
    const measured = await measureProject(pass, repository, coverageByKey.get(repository.key));
    if (!measured.ok) {
      const watched = await findRepositories(db);
      // Removed while the pass ran: its rows hang off the repository, so the write failed; the rest go on.
      if (watched.ok && !watched.value.some((candidate) => candidate.key === repository.key)) continue;
      return measured;
    }
  }
  const invoiced = await refreshInvoice(options);
  if (!invoiced.ok) return invoiced;
  const usage = await signalThresholds(options);
  if (!usage.ok) return usage;
  logger.info("ci usage read", {
    month: usage.value.month,
    spent_usd: usage.value.spentUsd,
    minutes: usage.value.minutes,
    runs: MAX_RUNS_PER_PASS - pass.runsLeft,
    incomplete: usage.value.incompleteProjects.length,
  });
  return ok();
}
