// The owner's moves on the Board (PL-2): a card goes from Backlog to Next (picked, last in Next) or back, and Next is
// put in a new order. A pick is checked against the project's stored state first, so only an item that sits in Backlog
// can be picked; a move back or a reorder of an item no longer picked changes nothing.
import { err, ok, type Clock, type Result } from "@softure-ai/core";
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
}

export async function movePlanItem({ db, clock }: MovePlanItemDependencies, input: MovePlanItemInput): Promise<Result<undefined>> {
  if (input.to === "backlog") {
    const removed = await deletePlanPick(db, input.pick);
    return removed.ok ? ok(undefined) : removed;
  }
  const reads = await findReads(db);
  if (!reads.ok) {
    return reads;
  }
  const read = reads.value.find((candidate) => candidate.key === input.pick.repositoryKey);
  if (!isPickable(read, input.pick)) {
    return err(NOT_PICKABLE);
  }
  const added = await insertPlanPick(db, { ...input.pick, pickedBy: input.memberId, pickedByName: input.memberName, pickedAt: clock.now() });
  return added.ok ? ok(undefined) : added;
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
