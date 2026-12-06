// The owner's moves on the Board (PL-2): a card goes from Backlog to Next (picked, last in Next) or back, and Next is
// put in a new order. A pick is checked against the project's stored state first, so only an item that sits in Backlog
// can be picked; a move back or a reorder of an item no longer picked changes nothing. A pick dropped into a place in
// Next (BD-1) carries Next's shown order after the drop: the pick and the new order are stored in one transaction. A
// whole roadmap dragged into Next picks all its Backlog items the same way, all or none.
import { err, ok, type Clock, type Err, type ErrorCode, type Result } from "@softure-ai/core";
import type { Queryable } from "@softure-ai/db";
import { deletePlanPick, findPlanPicks, insertPlanPick, reorderPlanPicks } from "../../modules/projects/plan-picks.ts";
import { findReads } from "../../modules/projects/reads.ts";
import { getPickKey, isPickable, mergePickOrder, type PickRef } from "./plan-picks.ts";

export const PLAN_MOVE_TARGETS = ["next", "backlog"] as const;
export type PlanMoveTarget = (typeof PLAN_MOVE_TARGETS)[number];

/** Refused: the item is not in Backlog of a project whose state reads (a storage failure keeps its own code). */
export const NOT_PICKABLE = "plan.not_pickable";

export interface MovePlanItemDependencies {
  readonly db: Queryable;
  readonly clock: Clock;
}

export interface MovePlanItemInput {
  readonly pick: PickRef;
  readonly to: PlanMoveTarget;
  /** Who moved it: the signed-in member's id and shown name. */
  readonly memberId: string;
  readonly memberName: string | null;
  /** Next's shown order once the pick sits in it (a drop into a place); without it the pick lands last. */
  readonly order?: readonly PickRef[];
}

/** Carries a failed step's result out of the transaction, so the transaction rolls back. */
class RolledBack extends Error {
  constructor(readonly result: Err<ErrorCode>) {
    super("plan pick rolled back");
  }
}

export async function movePlanItem({ db, clock }: MovePlanItemDependencies, input: MovePlanItemInput): Promise<Result<undefined>> {
  if (input.to === "backlog") {
    const removed = await deletePlanPick(db, input.pick);
    return removed.ok ? ok(undefined) : removed;
  }
  return pickPlanItems({ db, clock }, { picks: [input.pick], memberId: input.memberId, memberName: input.memberName, order: input.order });
}

export interface PickPlanItemsInput {
  /** The items to pick, in the order they land in Next. */
  readonly picks: readonly PickRef[];
  readonly memberId: string;
  readonly memberName: string | null;
  /** Next's shown order once the picks sit in it (a drop into a place); without it the picks land last. */
  readonly order?: readonly PickRef[];
}

/**
 * Picks one item or a whole roadmap's Backlog items at once (a roadmap dragged into Next): every one must sit in
 * Backlog, else none is stored; the picks and Next's new order are stored in one transaction.
 */
export async function pickPlanItems({ db, clock }: MovePlanItemDependencies, input: PickPlanItemsInput): Promise<Result<undefined>> {
  if (input.picks.length === 0) {
    return err(NOT_PICKABLE);
  }
  const reads = await findReads(db);
  if (!reads.ok) {
    return reads;
  }
  const readsByKey = new Map(reads.value.map((read) => [read.key, read]));
  if (!input.picks.every((pick) => isPickable(readsByKey.get(pick.repositoryKey), pick))) {
    return err(NOT_PICKABLE);
  }
  const pickedAt = clock.now();
  const { order } = input;
  try {
    return await db.transaction(async (tx) => {
      for (const pick of input.picks) {
        const added = await insertPlanPick(tx, { ...pick, pickedBy: input.memberId, pickedByName: input.memberName, pickedAt });
        if (!added.ok) {
          throw new RolledBack(added);
        }
      }
      if (order !== undefined) {
        const reordered = await reorderPlanItems({ db: tx }, order);
        if (!reordered.ok) {
          throw new RolledBack(reordered);
        }
      }
      return ok(undefined);
    });
  } catch (error) {
    // Only the rollback's carrier is expected here; anything else is a bug and propagates.
    if (error instanceof RolledBack) {
      return error.result;
    }
    throw error;
  }
}

/** Puts the picks shown in Next in their new order; picks the board did not show (another group) keep their places. */
export async function reorderPlanItems({ db }: Pick<MovePlanItemDependencies, "db">, shownOrder: readonly PickRef[]): Promise<Result<undefined>> {
  const picks = await findPlanPicks(db);
  if (!picks.ok) {
    return picks;
  }
  const byKey = new Map(picks.value.map((pick) => [getPickKey(pick), pick]));
  const order = mergePickOrder([...byKey.keys()], shownOrder.map(getPickKey)).flatMap((key) => {
    const pick = byKey.get(key);
    return pick === undefined ? [] : [pick];
  });
  return reorderPlanPicks(db, order);
}
