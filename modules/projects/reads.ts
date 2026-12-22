// The scan's reads of watched projects: one row per project, the latest status and the last good content.
import { errorLogLabel, ok, safeError, type CoreErrorCode, type Err, type Result } from "@softure-ai/core";
import { createLogger } from "@softure-ai/observability";
import type { Queryable } from "@softure-ai/db";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { reads, repositories } from "./schema.ts";
import { toStorableJson } from "../storable-json.ts";

export const READ_STATUSES = ["ok", "no_state", "state_too_old", "state_invalid", "not_readable", "unavailable"] as const;
export type ReadStatus = (typeof READ_STATUSES)[number];
export type IssuesStatus = "ok" | "not_readable" | "unavailable";

/** The forge failures a read names in its detail (a missing file is `no_state`, a rate limit pauses the scan). */
export const FORGE_FAILURE_CODES = ["refused", "unauthorized", "invalid_answer", "unavailable"] as const;

const readFailureDetailSchema = z.discriminatedUnion("kind", [
  /** The state does not match the contract: its first mismatches as `path: message` lines. */
  z.object({ kind: z.literal("contract"), mismatches: z.array(z.string()) }),
  /** The forge did not hand the file over: its HTTP status when it gave one, and the failure's kind. */
  z.object({ kind: z.literal("forge"), status: z.number().int().nullable(), code: z.enum(FORGE_FAILURE_CODES) }),
]);

/** What exactly failed in a read (RP-3). It comes from the project's file or the forge: text, never markup. */
export type ReadFailureDetail = z.infer<typeof readFailureDetailSchema>;

/** A stored detail, narrowed; anything else (a hand edit, a later shape) reads as none. */
function toFailureDetail(value: unknown): ReadFailureDetail | null {
  const parsed = readFailureDetailSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export interface ProjectRead {
  readonly key: string;
  readonly status: ReadStatus;
  readonly issuesStatus: IssuesStatus;
  /** The last good `context/state.json` (version 2), kept when a later read fails. */
  readonly state: unknown;
  /** The last good list of cockpit issues. */
  readonly issues: unknown;
  readonly readAt: Date;
  readonly lastGoodAt: Date | null;
  /** What exactly failed in this read; null when it succeeded or there is nothing more to say. */
  readonly failureDetail: ReadFailureDetail | null;
}

export interface RecordReadInput {
  readonly key: string;
  readonly status: ReadStatus;
  readonly issuesStatus: IssuesStatus;
  /** Set when the state was read and valid; `undefined` keeps the last good one. */
  readonly state?: unknown;
  /** Set when the issues were read; `undefined` keeps the last good ones. */
  readonly issues?: readonly unknown[];
  readonly readAt: Date;
  /** What exactly failed; null (or left out) clears the stored one. */
  readonly failureDetail?: ReadFailureDetail | null;
}

/** Writes one project's read; the last good state and issues stay when this read did not get them. */
export async function recordRead(db: Queryable, input: RecordReadInput): Promise<Result<undefined>> {
  const hasState = input.state !== undefined;
  const stateJson = hasState ? toStorableJson(input.state) : null;
  const issuesJson = input.issues === undefined ? null : toStorableJson(input.issues);
  const detailJson = input.failureDetail === undefined || input.failureDetail === null ? null : toStorableJson(input.failureDetail);
  try {
    await db.transaction(async (tx) => {
      await tx.execute(sql`
        insert into projects.reads (repository_key, status, issues_status, state, issues, read_at, last_good_at, failure_detail)
        values (
          ${input.key}, ${input.status}, ${input.issuesStatus}, ${stateJson}::jsonb,
          coalesce(${issuesJson}::jsonb, '[]'::jsonb), ${input.readAt}, ${hasState ? input.readAt : null}, ${detailJson}::jsonb
        )
        on conflict (repository_key) do update set
          status = excluded.status,
          issues_status = excluded.issues_status,
          state = coalesce(${stateJson}::jsonb, projects.reads.state),
          issues = coalesce(${issuesJson}::jsonb, projects.reads.issues),
          read_at = excluded.read_at,
          last_good_at = coalesce(excluded.last_good_at, projects.reads.last_good_at),
          failure_detail = excluded.failure_detail`);
      if (input.status === "ok" || input.status === "no_state") {
        await tx
          .update(repositories)
          .set({ hasState: input.status === "ok", checkedAt: input.readAt })
          .where(eq(repositories.repositoryKey, input.key));
      }
    });
    return ok();
  } catch (error) {
    return fail("recording a scan read", error);
  }
}

/** An open cockpit issue COCKPIT itself just created or found, in the shape the scan stores. */
export interface StoredIssueInput {
  readonly number: number;
  readonly title: string;
  readonly body: string;
  readonly url: string;
  readonly createdAt: string;
}

/**
 * Adds an open issue to a project's last good list of cockpit issues, so the screens built from stored reads show it
 * before the next scan (which replaces the list with the forge's, holding the same issue). True when it was added;
 * false when that number is already stored or the project has no read.
 */
export async function addStoredIssue(db: Queryable, key: string, issue: StoredIssueInput): Promise<Result<boolean>> {
  const issueJson = toStorableJson([{ ...issue, state: "open", closedAt: null }]);
  try {
    const result = await db.execute(sql`
      update projects.reads
      set issues = case when jsonb_typeof(issues) = 'array' then issues else '[]'::jsonb end || ${issueJson}::jsonb
      where repository_key = ${key}
        and not exists (
          select 1 from jsonb_array_elements(case when jsonb_typeof(issues) = 'array' then issues else '[]'::jsonb end) as stored
          where stored ->> 'number' = ${String(issue.number)}
        )
      returning repository_key`);
    return ok(result.rows.length > 0);
  } catch (error) {
    return fail("adding a stored issue", error);
  }
}

export async function findReads(db: Queryable): Promise<Result<ProjectRead[]>> {
  try {
    const rows = await db.select().from(reads);
    return ok(
      rows.map((row) => ({
        key: row.repositoryKey,
        status: row.status as ReadStatus,
        issuesStatus: row.issuesStatus as IssuesStatus,
        state: row.state,
        issues: row.issues,
        readAt: row.readAt,
        lastGoodAt: row.lastGoodAt,
        failureDetail: toFailureDetail(row.failureDetail),
      })),
    );
  } catch (error) {
    return fail("listing scan reads", error);
  }
}

const logger = createLogger("projects");

function fail(operation: string, error: unknown): Err<CoreErrorCode> {
  // The label names the error class and its safe code, never its text (a database error can hold the values).
  logger.error("storage call failed", { operation, error: errorLogLabel(error) });
  return safeError(error);
}
