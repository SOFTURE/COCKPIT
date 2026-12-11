// Broadcasts (CV-1) and their per-project sends. A send is claimed before the forge call; the unique index on the
// broadcast and the project lets exactly one claim win, however many sends of the same broadcast arrive at once.
import { errorLogLabel, ok, safeError, type CoreErrorCode, type Err, type Result } from "@softure-ai/core";
import { createLogger } from "@softure-ai/observability";
import type { Queryable } from "@softure-ai/db";
import { and, asc, desc, eq, gte, sql } from "drizzle-orm";
import { z } from "zod";
import { broadcastSends, broadcasts } from "./schema.ts";

export type SendStatus = "creating" | "sent" | "dispatched" | "failed";

/** How a broadcast was ordered (CT-40): from the panel (a scheduled task included) or by an assistant over MCP. */
export type BroadcastOrigin = "panel" | "mcp";

interface BroadcastBase {
  readonly id: string;
  readonly title: string;
  readonly sentBy: string;
  /** The sender's display name or email when they sent it. */
  readonly sentByName: string | null;
  readonly origin: BroadcastOrigin;
  /** The MCP client's name (an OAuth client or a token's label); null for the panel and for an unknown client. */
  readonly originClient: string | null;
  readonly createdAt: Date;
}

/** The workflow a workflow broadcast dispatches (WD-1): its file and its inputs. */
export interface BroadcastWorkflow {
  /** `.github/workflows/<file>`. */
  readonly path: string;
  readonly inputs: Readonly<Record<string, string>>;
}

/** An issue broadcast creates one cockpit issue per project; a workflow broadcast dispatches one workflow (WD-1). */
export type StoredBroadcast =
  | (BroadcastBase & { readonly kind: "issue"; readonly body: string })
  | (BroadcastBase & { readonly kind: "workflow"; readonly workflow: BroadcastWorkflow });

export type BroadcastKind = StoredBroadcast["kind"];

const storedInputsSchema = z.record(z.string(), z.string());

function toStoredBroadcast(row: typeof broadcasts.$inferSelect): StoredBroadcast {
  const base: BroadcastBase = {
    id: row.id,
    title: row.title,
    sentBy: row.sentBy,
    sentByName: row.sentByName,
    // The table's check holds the origin to its set.
    origin: row.origin as BroadcastOrigin,
    originClient: row.originClient,
    createdAt: row.createdAt,
  };
  // The table's check holds each kind's columns: a workflow broadcast has its path and inputs, an issue one its body.
  if (row.kind === "workflow" && row.workflowPath !== null) {
    const inputs = storedInputsSchema.safeParse(row.workflowInputs);
    return { ...base, kind: "workflow", workflow: { path: row.workflowPath, inputs: inputs.success ? inputs.data : {} } };
  }
  return { ...base, kind: "issue", body: row.body ?? "" };
}

function toBroadcastRow(broadcast: StoredBroadcast): typeof broadcasts.$inferInsert {
  const { kind, id, title, sentBy, sentByName, origin, originClient, createdAt } = broadcast;
  const base = { id, title, sentBy, sentByName, origin, originClient, createdAt, kind };
  return broadcast.kind === "issue"
    ? { ...base, body: broadcast.body, workflowPath: null, workflowInputs: null }
    : { ...base, body: null, workflowPath: broadcast.workflow.path, workflowInputs: { ...broadcast.workflow.inputs } };
}

export interface StoredSend {
  readonly id: number;
  readonly broadcastId: string;
  readonly repositoryKey: string;
  readonly fullName: string;
  readonly status: SendStatus;
  /** The reason code of a failed send. */
  readonly failure: string | null;
  /** The label of the token the forge refused, when a token's permissions explain the failure. */
  readonly failureToken: string | null;
  readonly issueNumber: number | null;
  readonly issueUrl: string | null;
  readonly updatedAt: Date;
  /** The ref a dispatch ran on (WD-1). */
  readonly dispatchRef: string | null;
  /** The forge's HTTP status of a failed send, when it answered with one. */
  readonly failureStatus: number | null;
  /** The run a dispatch started, when the forge named it or the scan found it. */
  readonly runId: number | null;
  readonly runUrl: string | null;
  /** When the dispatch ran (WD-3). */
  readonly dispatchedAt: Date | null;
  /** The run's state as the scan last read it (WD-3); null before the first read. */
  readonly runStatus: DispatchRunStatus | null;
  /** The forge's conclusion of a completed run. */
  readonly runConclusion: string | null;
}

/** A dispatched run's state (WD-3): `missing` when no run was found 30 minutes after the dispatch. */
export type DispatchRunStatus = "queued" | "running" | "completed" | "missing";

export interface NewSend {
  readonly broadcastId: string;
  readonly repositoryKey: string;
  readonly fullName: string;
  readonly at: Date;
}

export type SendClaim = { readonly kind: "claimed"; readonly id: number } | { readonly kind: "taken"; readonly existing: StoredSend };

function toStoredSend(row: typeof broadcastSends.$inferSelect): StoredSend {
  return {
    id: row.id,
    broadcastId: row.broadcastId,
    repositoryKey: row.repositoryKey,
    fullName: row.fullName,
    // The table's check holds the status to its set.
    status: row.status as SendStatus,
    failure: row.failure,
    failureToken: row.failureToken,
    issueNumber: row.issueNumber,
    issueUrl: row.issueUrl,
    updatedAt: row.updatedAt,
    dispatchRef: row.dispatchRef,
    failureStatus: row.failureStatus,
    runId: row.runId,
    runUrl: row.runUrl,
    dispatchedAt: row.dispatchedAt,
    // The table's check holds the run status to its set.
    runStatus: row.runStatus as DispatchRunStatus | null,
    runConclusion: row.runConclusion,
  };
}

/** Stores the broadcast unless one with its id exists; returns the stored one either way. */
export async function saveBroadcast(db: Queryable, broadcast: StoredBroadcast): Promise<Result<StoredBroadcast>> {
  try {
    await db.insert(broadcasts).values(toBroadcastRow(broadcast)).onConflictDoNothing({ target: broadcasts.id });
    const [row] = await db.select().from(broadcasts).where(eq(broadcasts.id, broadcast.id));
    if (row === undefined) {
      return fail("saving a broadcast", new Error("the broadcast was not stored"));
    }
    return ok(toStoredBroadcast(row));
  } catch (error) {
    return fail("saving a broadcast", error);
  }
}

export async function findBroadcast(db: Queryable, id: string): Promise<Result<StoredBroadcast | null>> {
  try {
    const [row] = await db.select().from(broadcasts).where(eq(broadcasts.id, id));
    return ok(row === undefined ? null : toStoredBroadcast(row));
  } catch (error) {
    return fail("reading a broadcast", error);
  }
}

/** Every broadcast, newest first. */
export async function findBroadcasts(db: Queryable): Promise<Result<StoredBroadcast[]>> {
  try {
    const rows = await db.select().from(broadcasts).orderBy(desc(broadcasts.createdAt), desc(broadcasts.id));
    return ok(rows.map(toStoredBroadcast));
  } catch (error) {
    return fail("listing broadcasts", error);
  }
}

/** Whose broadcasts a delete may remove: any (an admin) or only those one member sent. */
export type BroadcastDeleteScope = { readonly kind: "any" } | { readonly kind: "sender"; readonly userId: string };

/**
 * Removes one broadcast from COCKPIT's history; the foreign key's cascade removes its sends. The issues it created in
 * the projects stay. The scope is part of the one conditional `DELETE`, so a broadcast someone else sent is never
 * removed for a member limited to their own. Returns whether a broadcast was removed.
 */
export async function deleteBroadcast(db: Queryable, id: string, scope: BroadcastDeleteScope): Promise<Result<boolean>> {
  try {
    const condition = scope.kind === "any" ? eq(broadcasts.id, id) : and(eq(broadcasts.id, id), eq(broadcasts.sentBy, scope.userId));
    const deleted = await db.delete(broadcasts).where(condition).returning({ id: broadcasts.id });
    return ok(deleted.length === 1);
  } catch (error) {
    return fail("deleting a broadcast", error);
  }
}

/** The sends of one broadcast, or of every broadcast when `broadcastId` is null, by project. */
export async function findSends(db: Queryable, broadcastId: string | null): Promise<Result<StoredSend[]>> {
  try {
    const query = db.select().from(broadcastSends);
    const rows = await (broadcastId === null ? query : query.where(eq(broadcastSends.broadcastId, broadcastId))).orderBy(
      asc(broadcastSends.repositoryKey),
    );
    return ok(rows.map(toStoredSend));
  } catch (error) {
    return fail("listing broadcast sends", error);
  }
}

/** Claims the send of a broadcast to one project; when a send exists, returns it instead. */
export async function claimSend(db: Queryable, send: NewSend): Promise<Result<SendClaim>> {
  try {
    const inserted = await db.execute<{ id: number }>(sql`
      insert into projects.broadcast_sends (broadcast_id, repository_key, full_name, status, updated_at)
      values (${send.broadcastId}, ${send.repositoryKey}, ${send.fullName}, 'creating', ${send.at})
      on conflict (broadcast_id, repository_key) do nothing
      returning id`);
    const id = inserted.rows[0]?.id;
    if (id !== undefined) {
      return ok({ kind: "claimed", id: Number(id) });
    }
    const [row] = await db
      .select()
      .from(broadcastSends)
      .where(and(eq(broadcastSends.broadcastId, send.broadcastId), eq(broadcastSends.repositoryKey, send.repositoryKey)));
    if (row === undefined) {
      return fail("claiming a broadcast send", new Error("the competing send disappeared"));
    }
    return ok({ kind: "taken", existing: toStoredSend(row) });
  } catch (error) {
    return fail("claiming a broadcast send", error);
  }
}

/**
 * Takes over a failed send, or one left `creating` by a request that died, as it was read (`existing`): only one
 * caller can, because the update matches the row's status and its time.
 */
export async function takeOverSend(db: Queryable, existing: StoredSend, at: Date): Promise<Result<boolean>> {
  try {
    const updated = await db
      .update(broadcastSends)
      .set({ status: "creating", failure: null, failureToken: null, failureStatus: null, updatedAt: at })
      .where(
        and(
          eq(broadcastSends.id, existing.id),
          eq(broadcastSends.status, existing.status),
          eq(broadcastSends.updatedAt, existing.updatedAt),
        ),
      )
      .returning({ id: broadcastSends.id });
    return ok(updated.length === 1);
  } catch (error) {
    return fail("taking over a broadcast send", error);
  }
}

export async function markSendSent(
  db: Queryable,
  id: number,
  issue: { readonly number: number; readonly url: string },
  at: Date,
): Promise<Result<undefined>> {
  try {
    const rows = await db
      .update(broadcastSends)
      .set({ status: "sent", failure: null, failureToken: null, issueNumber: issue.number, issueUrl: issue.url, updatedAt: at })
      .where(and(eq(broadcastSends.id, id), eq(broadcastSends.status, "creating")))
      .returning({ id: broadcastSends.id });
    if (rows.length === 0) {
      // The claim is no longer open: another request (a takeover of a stale claim) recorded its outcome first.
      logger.warn("outcome already recorded, this one dropped", { operation: "recording a sent broadcast", id });
    }
    return ok();
  } catch (error) {
    return fail("recording a sent broadcast", error);
  }
}

/** What a dispatch left (WD-1): the ref it ran on, and the run when the forge named it. */
export interface SendDispatch {
  readonly ref: string;
  readonly runId: number | null;
  readonly runUrl: string | null;
  readonly at: Date;
}

export async function markSendDispatched(db: Queryable, id: number, dispatch: SendDispatch): Promise<Result<undefined>> {
  try {
    const rows = await db
      .update(broadcastSends)
      .set({
        status: "dispatched",
        failure: null,
        failureToken: null,
        failureStatus: null,
        dispatchRef: dispatch.ref,
        runId: dispatch.runId,
        runUrl: dispatch.runUrl,
        dispatchedAt: dispatch.at,
        runStatus: null,
        runConclusion: null,
        runCheckedAt: null,
        updatedAt: dispatch.at,
      })
      .where(and(eq(broadcastSends.id, id), eq(broadcastSends.status, "creating")))
      .returning({ id: broadcastSends.id });
    if (rows.length === 0) {
      // The claim is no longer open: another request (a takeover of a stale claim) recorded its outcome first.
      logger.warn("outcome already recorded, this one dropped", { operation: "recording a dispatched broadcast send", id });
    }
    return ok();
  } catch (error) {
    return fail("recording a dispatched broadcast send", error);
  }
}

/** A project's dispatched send as the run refresh needs it (WD-3). */
export interface RecentDispatch {
  readonly id: number;
  readonly workflowPath: string;
  readonly ref: string;
  readonly dispatchedAt: Date;
  readonly runId: number | null;
  readonly runStatus: DispatchRunStatus | null;
}

/** A project's dispatched sends since `since`, oldest dispatch first, each with its broadcast's workflow. */
export async function findRecentDispatches(db: Queryable, repositoryKey: string, since: Date): Promise<Result<RecentDispatch[]>> {
  try {
    const rows = await db
      .select({
        id: broadcastSends.id,
        workflowPath: broadcasts.workflowPath,
        ref: broadcastSends.dispatchRef,
        dispatchedAt: broadcastSends.dispatchedAt,
        runId: broadcastSends.runId,
        runStatus: broadcastSends.runStatus,
      })
      .from(broadcastSends)
      .innerJoin(broadcasts, eq(broadcasts.id, broadcastSends.broadcastId))
      .where(
        and(eq(broadcastSends.repositoryKey, repositoryKey), eq(broadcastSends.status, "dispatched"), gte(broadcastSends.dispatchedAt, since)),
      )
      .orderBy(asc(broadcastSends.dispatchedAt), asc(broadcastSends.id));
    return ok(
      rows.flatMap((row) =>
        // The table's checks give a dispatched send its ref and time, and its broadcast a workflow path.
        row.workflowPath === null || row.ref === null || row.dispatchedAt === null
          ? []
          : [{ id: row.id, workflowPath: row.workflowPath, ref: row.ref, dispatchedAt: row.dispatchedAt, runId: row.runId, runStatus: row.runStatus as DispatchRunStatus | null }],
      ),
    );
  } catch (error) {
    return fail("listing a project's dispatches", error);
  }
}

/** The run a dispatch started, as the scan read it. */
export interface DispatchRunRecord {
  readonly runId: number;
  readonly runUrl: string;
  readonly status: Exclude<DispatchRunStatus, "missing">;
  readonly conclusion: string | null;
  readonly at: Date;
}

/** Records a dispatched send's run; the send's own time (`updated_at`, the takeover guard) stays as it is. */
export async function recordDispatchRun(db: Queryable, id: number, run: DispatchRunRecord): Promise<Result<undefined>> {
  try {
    await db
      .update(broadcastSends)
      .set({ runId: run.runId, runUrl: run.runUrl, runStatus: run.status, runConclusion: run.conclusion, runCheckedAt: run.at })
      .where(and(eq(broadcastSends.id, id), eq(broadcastSends.status, "dispatched")));
    return ok();
  } catch (error) {
    return fail("recording a dispatch's run", error);
  }
}

/** Marks a dispatched send whose run was not found in time: the scan stops looking for it. */
export async function recordDispatchRunMissing(db: Queryable, id: number, at: Date): Promise<Result<undefined>> {
  try {
    await db
      .update(broadcastSends)
      .set({ runStatus: "missing", runConclusion: null, runCheckedAt: at })
      .where(and(eq(broadcastSends.id, id), eq(broadcastSends.status, "dispatched"), sql`${broadcastSends.runId} is null`));
    return ok();
  } catch (error) {
    return fail("recording a dispatch without a run", error);
  }
}

export interface SendFailureRecord {
  /** The reason code. */
  readonly failure: string;
  /** The label of the refused token, or `null`. */
  readonly token: string | null;
  /** The forge's HTTP status, when it answered with one; left out reads as none. */
  readonly status?: number | null;
  readonly at: Date;
}

export async function markSendFailed(db: Queryable, id: number, record: SendFailureRecord): Promise<Result<undefined>> {
  try {
    const rows = await db
      .update(broadcastSends)
      .set({ status: "failed", failure: record.failure, failureToken: record.token, failureStatus: record.status ?? null, updatedAt: record.at })
      .where(and(eq(broadcastSends.id, id), eq(broadcastSends.status, "creating")))
      .returning({ id: broadcastSends.id });
    if (rows.length === 0) {
      // The claim is no longer open: another request (a takeover of a stale claim) recorded its outcome first.
      logger.warn("outcome already recorded, this one dropped", { operation: "recording a failed broadcast send", id });
    }
    return ok();
  } catch (error) {
    return fail("recording a failed broadcast send", error);
  }
}

const logger = createLogger("projects");

function fail(operation: string, error: unknown): Err<CoreErrorCode> {
  // The label names the error class and its safe code, never its text (a database error can hold the values).
  logger.error("storage call failed", { operation, error: errorLogLabel(error) });
  return safeError(error);
}
