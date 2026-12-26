// The owner's answers (FR-5, FR-6). An answer is claimed before the forge call; the unique index on the project, the
// entry id and the entry text lets exactly one claim of the same entry text win, however many arrive at once.
import { errorLogLabel, ok, safeError, type CoreErrorCode, type Err, type Result } from "@softure-ai/core";
import { createLogger } from "@softure-ai/observability";
import type { Queryable } from "@softure-ai/db";
import { and, asc, eq, inArray, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { stripComments } from "../strip-comments.ts";
import { answers } from "./schema.ts";

export type AnswerValue = "yes" | "no" | "later";
export type AnswerStatus = "creating" | "sent";
export type EntryKind = "word" | "decision" | "step" | "secret";

export interface StoredAnswer {
  readonly id: number;
  readonly repositoryKey: string;
  readonly fullName: string;
  readonly entryId: string;
  readonly entryText: string;
  readonly entryKind: EntryKind;
  readonly entrySource: string;
  readonly entryItem: string | null;
  readonly answer: AnswerValue;
  readonly note: string | null;
  readonly answeredBy: string;
  /** The answerer's display name or email when they answered; null for answers older than the record of it. */
  readonly answeredByName: string | null;
  readonly answeredAt: Date;
  readonly status: AnswerStatus;
  readonly issueNumber: number | null;
  readonly issueUrl: string | null;
  /** When the scan saw the answer's own issue closed (#166); null while it is not known to be closed. */
  readonly issueClosedAt: Date | null;
}

export type NewAnswer = Omit<StoredAnswer, "id" | "status" | "issueNumber" | "issueUrl" | "issueClosedAt">;

/** A sent answer whose issue the scan has not yet seen closed. */
export interface AnswerAwaitingClosure {
  readonly id: number;
  readonly issueNumber: number;
}

export type ClaimOutcome = { readonly kind: "claimed"; readonly id: number } | { readonly kind: "taken"; readonly existing: StoredAnswer };

function toStoredAnswer(row: typeof answers.$inferSelect): StoredAnswer {
  return {
    id: row.id,
    repositoryKey: row.repositoryKey,
    fullName: row.fullName,
    entryId: row.entryId,
    // As the scan reads the entry (`parseProjectState`): an answer stored before it left comments out still matches.
    entryText: stripComments(row.entryText),
    // The table's checks hold these to their sets.
    entryKind: row.entryKind as EntryKind,
    entrySource: row.entrySource,
    entryItem: row.entryItem,
    answer: row.answer as AnswerValue,
    note: row.note,
    answeredBy: row.answeredBy,
    answeredByName: row.answeredByName,
    answeredAt: row.answeredAt,
    status: row.status as AnswerStatus,
    issueNumber: row.issueNumber,
    issueUrl: row.issueUrl,
    issueClosedAt: row.issueClosedAt,
  };
}

/** Claims the answer of one entry text; when another answer holds it, returns that one instead. */
export async function claimAnswer(db: Queryable, answer: NewAnswer): Promise<Result<ClaimOutcome>> {
  try {
    const inserted = await db.execute<{ id: number }>(sql`
      insert into projects.answers (
        repository_key, full_name, entry_id, entry_text, entry_kind, entry_source, entry_item,
        answer, note, answered_by, answered_by_name, answered_at, status
      ) values (
        ${answer.repositoryKey}, ${answer.fullName}, ${answer.entryId}, ${answer.entryText}, ${answer.entryKind},
        ${answer.entrySource}, ${answer.entryItem}, ${answer.answer}, ${answer.note}, ${answer.answeredBy},
        ${answer.answeredByName}, ${answer.answeredAt}, 'creating'
      )
      on conflict (repository_key, entry_id, md5(entry_text)) do nothing
      returning id`);
    const id = inserted.rows[0]?.id;
    if (id !== undefined) {
      return ok({ kind: "claimed", id: Number(id) });
    }
    const [row] = await db
      .select()
      .from(answers)
      .where(
        and(
          eq(answers.repositoryKey, answer.repositoryKey),
          eq(answers.entryId, answer.entryId),
          sql`md5(${answers.entryText}) = md5(${answer.entryText})`,
        ),
      );
    if (row === undefined) {
      // The holder was released between the insert and the read: the caller may try again.
      return fail("claiming an answer", new Error("the competing answer was released"));
    }
    return ok({ kind: "taken", existing: toStoredAnswer(row) });
  } catch (error) {
    return fail("claiming an answer", error);
  }
}

/**
 * Takes over a claim that has stayed `creating` since before `staleBefore` (a request that died mid-way), with the
 * new answer's values. Returns whether this caller now holds it; only one caller can.
 */
export async function takeOverStaleClaim(db: Queryable, id: number, staleBefore: Date, answer: NewAnswer): Promise<Result<boolean>> {
  try {
    const updated = await db
      .update(answers)
      .set({
        answer: answer.answer,
        note: answer.note,
        answeredBy: answer.answeredBy,
        answeredByName: answer.answeredByName,
        answeredAt: answer.answeredAt,
      })
      .where(and(eq(answers.id, id), eq(answers.status, "creating"), lt(answers.answeredAt, staleBefore)))
      .returning({ id: answers.id });
    return ok(updated.length === 1);
  } catch (error) {
    return fail("taking over a stale answer", error);
  }
}

/**
 * Claims an entry again after a settled answer its project keeps it for (its issue is closed), for a new answer; the
 * earlier issue stays in the project. Returns whether this request took it: of two at once, one does.
 */
export async function reclaimKeptAnswer(db: Queryable, settled: StoredAnswer, answer: NewAnswer): Promise<Result<boolean>> {
  try {
    const updated = await db
      .update(answers)
      .set({
        answer: answer.answer,
        note: answer.note,
        answeredBy: answer.answeredBy,
        answeredByName: answer.answeredByName,
        answeredAt: answer.answeredAt,
        status: "creating",
        issueNumber: null,
        issueUrl: null,
        issueClosedAt: null,
      })
      .where(and(eq(answers.id, settled.id), eq(answers.status, "sent"), eq(answers.answer, settled.answer), eq(answers.issueNumber, settled.issueNumber ?? 0), isNotNull(answers.issueClosedAt)))
      .returning({ id: answers.id });
    return ok(updated.length === 1);
  } catch (error) {
    return fail("answering a put-off entry again", error);
  }
}

/** Puts back the settled answer a refused new one had taken over (`reclaimKeptAnswer`), as it was. */
export async function restoreKeptAnswer(db: Queryable, previous: StoredAnswer): Promise<Result<undefined>> {
  try {
    await db
      .update(answers)
      .set({
        answer: previous.answer,
        note: previous.note,
        answeredBy: previous.answeredBy,
        answeredByName: previous.answeredByName,
        answeredAt: previous.answeredAt,
        status: previous.status,
        issueNumber: previous.issueNumber,
        issueUrl: previous.issueUrl,
        issueClosedAt: previous.issueClosedAt,
      })
      .where(and(eq(answers.id, previous.id), eq(answers.status, "creating")));
    return ok();
  } catch (error) {
    return fail("restoring a put-off answer", error);
  }
}

/** Values an answer is recorded with; a taken-over claim that adopts the dead request's issue restores that request's. */
export type AnswerValues = Pick<NewAnswer, "answer" | "note" | "answeredBy" | "answeredByName" | "answeredAt">;

/**
 * Records the issue of every claim it answers, in one statement: an issue for several entries with the same step is
 * recorded for all of them or for none.
 */
export async function markAnswersSent(
  db: Queryable,
  ids: readonly number[],
  issue: { readonly number: number; readonly url: string },
  values?: AnswerValues,
): Promise<Result<undefined>> {
  try {
    const rows = await db
      .update(answers)
      .set({ ...values, status: "sent", issueNumber: issue.number, issueUrl: issue.url })
      .where(and(inArray(answers.id, [...ids]), eq(answers.status, "creating")))
      .returning({ id: answers.id });
    if (rows.length < ids.length) {
      // A claim is no longer open: another request (a takeover of a stale claim) recorded its outcome first.
      logger.warn("outcome already recorded, this one dropped", { operation: "recording a sent answer", ids: ids.join(",") });
    }
    return ok();
  } catch (error) {
    return fail("recording a sent answer", error);
  }
}

/** Drops a claim whose issue was not created, so the entry stays unanswered. */
export async function releaseAnswer(db: Queryable, id: number): Promise<Result<undefined>> {
  try {
    await db.delete(answers).where(and(eq(answers.id, id), eq(answers.status, "creating")));
    return ok();
  } catch (error) {
    return fail("releasing an answer", error);
  }
}

export async function findAnswers(db: Queryable): Promise<Result<StoredAnswer[]>> {
  try {
    const rows = await db.select().from(answers).orderBy(asc(answers.answeredAt), asc(answers.id));
    return ok(rows.map(toStoredAnswer));
  } catch (error) {
    return fail("listing answers", error);
  }
}

/** The sent answers of one project whose issue is not yet known to be closed, oldest first. */
export async function findAnswersAwaitingClosure(db: Queryable, repositoryKey: string): Promise<Result<AnswerAwaitingClosure[]>> {
  try {
    const rows = await db
      .select({ id: answers.id, issueNumber: answers.issueNumber })
      .from(answers)
      .where(and(eq(answers.repositoryKey, repositoryKey), eq(answers.status, "sent"), isNull(answers.issueClosedAt)))
      .orderBy(asc(answers.id));
    // A sent answer always has its issue number (the table's check).
    return ok(rows.flatMap((row) => (row.issueNumber === null ? [] : [{ id: row.id, issueNumber: row.issueNumber }])));
  } catch (error) {
    return fail("listing answers awaiting their issue's closure", error);
  }
}

/** Records that the answer's issue was seen closed; a closure already recorded is kept. */
export async function recordAnswerIssueClosed(db: Queryable, id: number, closedAt: Date): Promise<Result<undefined>> {
  try {
    await db
      .update(answers)
      .set({ issueClosedAt: closedAt })
      .where(and(eq(answers.id, id), eq(answers.status, "sent"), isNull(answers.issueClosedAt)));
    return ok();
  } catch (error) {
    return fail("recording an answer's closed issue", error);
  }
}

const logger = createLogger("projects");

function fail(operation: string, error: unknown): Err<CoreErrorCode> {
  // The label names the error class and its safe code, never its text (a database error can hold the values).
  logger.error("storage call failed", { operation, error: errorLogLabel(error) });
  return safeError(error);
}
