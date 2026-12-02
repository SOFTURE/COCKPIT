// The owner's picks on the Board (PL-2): roadmap items moved from Backlog to Next, kept in the owner's order and shared
// by every signed-in member. One row per item; the database's unique index makes a second pick of the same item a no-op.
import { errorLogLabel, ok, safeError, type CoreErrorCode, type Err, type Result } from "@softure-ai/core";
import { createLogger } from "@softure-ai/observability";
import type { Queryable } from "@softure-ai/db";
import { and, asc, eq, or, sql, type SQL } from "drizzle-orm";
import { planPicks } from "./schema.ts";

/** One item on a roadmap of a watched project. */
export interface PlanPickRef {
  readonly repositoryKey: string;
  readonly roadmapSlug: string;
  readonly itemId: string;
}

export interface PlanPickRow extends PlanPickRef {
  readonly position: number;
  readonly pickedBy: string;
  readonly pickedByName: string | null;
  readonly pickedAt: Date;
}

export interface InsertPlanPickInput extends PlanPickRef {
  readonly pickedBy: string;
  readonly pickedByName: string | null;
  readonly pickedAt: Date;
}

const COLUMNS = {
  repositoryKey: planPicks.repositoryKey,
  roadmapSlug: planPicks.roadmapSlug,
  itemId: planPicks.itemId,
  position: planPicks.position,
  pickedBy: planPicks.pickedBy,
  pickedByName: planPicks.pickedByName,
  pickedAt: planPicks.pickedAt,
};

function matches(ref: PlanPickRef): SQL {
  // `and` of three defined conditions is never undefined.
  return and(eq(planPicks.repositoryKey, ref.repositoryKey), eq(planPicks.roadmapSlug, ref.roadmapSlug), eq(planPicks.itemId, ref.itemId)) as SQL;
}

/** Every pick in the owner's order (position, then the older pick first). */
export async function findPlanPicks(db: Queryable): Promise<Result<PlanPickRow[]>> {
  try {
    return ok(await db.select(COLUMNS).from(planPicks).orderBy(asc(planPicks.position), asc(planPicks.id)));
  } catch (error) {
    return fail("listing the plan picks", error);
  }
}

/** Puts the item last in Next; true when it was added, false when it was already picked. */
export async function insertPlanPick(db: Queryable, input: InsertPlanPickInput): Promise<Result<boolean>> {
  try {
    const rows = await db
      .insert(planPicks)
      .values({
        repositoryKey: input.repositoryKey,
        roadmapSlug: input.roadmapSlug,
        itemId: input.itemId,
        position: sql`(select coalesce(max(${planPicks.position}) + 1, 0) from ${planPicks})`,
        pickedBy: input.pickedBy,
        pickedByName: input.pickedByName,
        pickedAt: input.pickedAt,
      })
      .onConflictDoNothing()
      .returning({ id: planPicks.id });
    return ok(rows.length > 0);
  } catch (error) {
    return fail("adding a plan pick", error);
  }
}

/** Takes the item out of Next; true when it was there. */
export async function deletePlanPick(db: Queryable, ref: PlanPickRef): Promise<Result<boolean>> {
  try {
    const rows = await db.delete(planPicks).where(matches(ref)).returning({ id: planPicks.id });
    return ok(rows.length > 0);
  } catch (error) {
    return fail("removing a plan pick", error);
  }
}

/** Removes several picks at once (stale ones); how many went. */
export async function deletePlanPicks(db: Queryable, refs: readonly PlanPickRef[]): Promise<Result<number>> {
  if (refs.length === 0) {
    return ok(0);
  }
  try {
    const rows = await db
      .delete(planPicks)
      .where(or(...refs.map(matches)))
      .returning({ id: planPicks.id });
    return ok(rows.length);
  } catch (error) {
    return fail("removing stale plan picks", error);
  }
}

/** Gives the listed picks the positions 0, 1, 2… in the given order, in one transaction; unknown items change nothing. */
export async function reorderPlanPicks(db: Queryable, order: readonly PlanPickRef[]): Promise<Result<undefined>> {
  try {
    await db.transaction(async (tx) => {
      for (const [position, ref] of order.entries()) {
        await tx.update(planPicks).set({ position }).where(matches(ref));
      }
    });
    return ok(undefined);
  } catch (error) {
    return fail("reordering the plan picks", error);
  }
}

const logger = createLogger("projects");

function fail(operation: string, error: unknown): Err<CoreErrorCode> {
  // The label names the error class and its safe code, never its text (a database error can hold the values).
  logger.error("storage call failed", { operation, error: errorLogLabel(error) });
  return safeError(error);
}
