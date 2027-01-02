// The billed CI jobs of watched projects and how far each project was read. A run's jobs are written together with the
// run, so a run is either read whole or not at all.
import { errorLogLabel, ok, safeError, type CoreErrorCode, type Err, type Result } from "@softure-ai/core";
import { createLogger } from "@softure-ai/observability";
import type { Queryable } from "@softure-ai/db";
import { sql } from "drizzle-orm";

export type CiProvider = "github-hosted" | "ubicloud" | "self-hosted";

/** How the last read of a project ended; `partial` read some of its runs. */
export type CoverageStatus = "ok" | "partial" | "not_readable" | "unavailable";

/** One job a runner took. */
export interface BilledJob {
  readonly id: number;
  readonly workflowPath: string;
  readonly workflowName: string;
  readonly provider: CiProvider;
  /** Started minutes, as the providers bill. */
  readonly minutes: number;
  /** List price of the runner; null when it has none (an own runner). */
  readonly usdPerMinute: number | null;
  readonly startedAt: Date;
}

export interface ReadRun {
  readonly id: number;
  /** The forge's `updated_at`: a rerun moves it, so the run is read again. */
  readonly updatedAt: string;
  readonly jobs: readonly BilledJob[];
}

export interface Coverage {
  readonly key: string;
  readonly status: CoverageStatus;
  /** Null until the forge told. */
  readonly isPrivate: boolean | null;
  /** When the whole window was last read without a gap; null asks the next pass for it. */
  readonly sweptAt: Date | null;
  readonly readAt: Date;
}

/** The month's jobs of one workflow on one kind of runner. */
export interface WorkflowMinutes {
  readonly key: string;
  readonly workflowPath: string;
  readonly workflowName: string;
  readonly provider: CiProvider;
  readonly usdPerMinute: number | null;
  readonly minutes: number;
}

export interface Period {
  readonly start: Date;
  readonly end: Date;
}

/** The runs of a project already read, by id, with the `updated_at` they had. */
export async function findReadRuns(db: Queryable, key: string): Promise<Result<Map<number, number>>> {
  try {
    const answer = await db.execute<{ run_id: string | number; updated_at: string | Date }>(sql`
      select run_id, updated_at from ci_usage.runs where repository_key = ${key}`);
    return ok(new Map(answer.rows.map((row) => [Number(row.run_id), new Date(row.updated_at).getTime()])));
  } catch (error) {
    return fail("listing read runs", error);
  }
}

/** Stores runs with their jobs, replacing what an earlier read stored of them; three statements however many there are. */
export async function recordRuns(db: Queryable, key: string, runs: readonly ReadRun[]): Promise<Result<undefined>> {
  if (runs.length === 0) {
    return ok();
  }
  const runRows = JSON.stringify(runs.map((run) => ({ run_id: run.id, updated_at: run.updatedAt })));
  const jobRows = JSON.stringify(
    runs.flatMap((run) =>
      run.jobs.map((job) => ({
        run_id: run.id,
        job_id: job.id,
        workflow_path: job.workflowPath,
        workflow_name: job.workflowName,
        provider: job.provider,
        minutes: job.minutes,
        usd_per_minute: job.usdPerMinute,
        started_at: job.startedAt.toISOString(),
      })),
    ),
  );
  try {
    await db.transaction(async (tx) => {
      await tx.execute(sql`
        delete from ci_usage.runs where repository_key = ${key}
          and run_id in (select run_id from jsonb_to_recordset(${runRows}::jsonb) as read(run_id bigint))`);
      await tx.execute(sql`
        insert into ci_usage.runs (repository_key, run_id, updated_at)
        select ${key}, run_id, updated_at from jsonb_to_recordset(${runRows}::jsonb) as read(run_id bigint, updated_at timestamptz)`);
      await tx.execute(sql`
        insert into ci_usage.jobs (repository_key, run_id, job_id, workflow_path, workflow_name, provider, minutes, usd_per_minute, started_at)
        select ${key}, run_id, job_id, workflow_path, workflow_name, provider, minutes, usd_per_minute, started_at
        from jsonb_to_recordset(${jobRows}::jsonb) as read(run_id bigint, job_id bigint, workflow_path text, workflow_name text,
          provider text, minutes integer, usd_per_minute numeric, started_at timestamptz)`);
    });
    return ok();
  } catch (error) {
    return fail("recording runs", error);
  }
}

export async function recordCoverage(db: Queryable, coverage: Coverage): Promise<Result<undefined>> {
  try {
    await db.execute(sql`
      insert into ci_usage.coverage (repository_key, status, is_private, swept_at, read_at)
      values (${coverage.key}, ${coverage.status}, ${coverage.isPrivate}, ${coverage.sweptAt}, ${coverage.readAt})
      on conflict (repository_key) do update set
        status = excluded.status, is_private = excluded.is_private, swept_at = excluded.swept_at, read_at = excluded.read_at`);
    return ok();
  } catch (error) {
    return fail("recording coverage", error);
  }
}

export async function findCoverage(db: Queryable): Promise<Result<Coverage[]>> {
  type Row = { repository_key: string; status: CoverageStatus; is_private: boolean | null; swept_at: string | Date | null; read_at: string | Date };
  try {
    const answer = await db.execute<Row>(sql`select repository_key, status, is_private, swept_at, read_at from ci_usage.coverage`);
    return ok(
      answer.rows.map((row) => ({
        key: row.repository_key,
        status: row.status,
        isPrivate: row.is_private,
        sweptAt: row.swept_at === null ? null : new Date(row.swept_at),
        readAt: new Date(row.read_at),
      })),
    );
  } catch (error) {
    return fail("listing coverage", error);
  }
}

/** The minutes of every workflow in a period, by the start of each job. A renamed workflow keeps its newest name. */
export async function sumWorkflowMinutes(db: Queryable, { start, end }: Period): Promise<Result<WorkflowMinutes[]>> {
  type Row = { repository_key: string; workflow_path: string; workflow_name: string; provider: CiProvider; usd_per_minute: string | number | null; minutes: string | number };
  try {
    const answer = await db.execute<Row>(sql`
      select repository_key, workflow_path, (array_agg(workflow_name order by started_at desc))[1] as workflow_name,
        provider, usd_per_minute, sum(minutes) as minutes
      from ci_usage.jobs where started_at >= ${start} and started_at < ${end}
      group by repository_key, workflow_path, provider, usd_per_minute`);
    return ok(
      answer.rows.map((row) => ({
        key: row.repository_key,
        workflowPath: row.workflow_path,
        workflowName: row.workflow_name,
        provider: row.provider,
        usdPerMinute: row.usd_per_minute === null ? null : Number(row.usd_per_minute),
        minutes: Number(row.minutes),
      })),
    );
  } catch (error) {
    return fail("summing workflow minutes", error);
  }
}

/** Deletes the runs that last changed before `before`, with their jobs: none of them can cost anything later. */
export async function deleteRunsBefore(db: Queryable, before: Date): Promise<Result<undefined>> {
  try {
    await db.execute(sql`delete from ci_usage.runs where updated_at < ${before}`);
    return ok();
  } catch (error) {
    return fail("deleting old runs", error);
  }
}

const logger = createLogger("ci-usage");

export function fail(operation: string, error: unknown): Err<CoreErrorCode> {
  // The label names the error class and its safe code, never its text (a database error can hold the values).
  logger.error("storage call failed", { operation, error: errorLogLabel(error) });
  return safeError(error);
}
