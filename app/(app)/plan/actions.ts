"use server";

// The Board's moves (PL-2): a signed-in member moves a card between Backlog and Next, or puts Next in a new order. The
// pick is COCKPIT's own record, shared by the team (FR-16), never a write to a watched repository.
import { requireUser } from "@softure-ai/auth/next";
import { systemClock } from "@softure-ai/core";
import { createLogger } from "@softure-ai/observability";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getMessages } from "../../../messages/index.ts";
import config from "../../../softure.config.ts";
import { getDatabase } from "../../../src/database.ts";
import { movePlanItem, NOT_PICKABLE, PLAN_MOVE_TARGETS, reorderPlanItems } from "../../../src/plan/move-plan-item.ts";
import type { PlanMoveState } from "../../../src/plan/plan-move-state.ts";
import { getAnswererName } from "../../../src/team/answerer-name.ts";

const logger = createLogger("plan");

const pickSchema = z.object({
  repositoryKey: z.string().min(1).max(200),
  roadmapSlug: z.string().min(1).max(200),
  itemId: z.string().min(1).max(40),
});

const moveSchema = z.object({ pick: pickSchema, to: z.enum(PLAN_MOVE_TARGETS) });

const reorderSchema = z.array(pickSchema).min(1).max(500);

export async function movePlanItemAction(input: unknown): Promise<PlanMoveState> {
  const user = await requireUser();
  const copy = getMessages(config.locale).plan.move;
  const parsed = moveSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "failed", message: copy.invalid };
  }
  const { db } = await getDatabase();
  const result = await movePlanItem({ db, clock: systemClock }, { ...parsed.data, memberId: user.id, memberName: getAnswererName(user) });
  if (!result.ok) {
    if (result.error === NOT_PICKABLE) {
      return { status: "failed", message: copy.notPickable };
    }
    logger.warn("moving a plan item failed", { user_id: user.id, to: parsed.data.to, code: result.error });
    return { status: "failed", message: copy.failed };
  }
  revalidatePath("/plan");
  return { status: "moved" };
}

export async function reorderPlanItemsAction(input: unknown): Promise<PlanMoveState> {
  const user = await requireUser();
  const copy = getMessages(config.locale).plan.move;
  const parsed = reorderSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "failed", message: copy.invalid };
  }
  const { db } = await getDatabase();
  const result = await reorderPlanItems({ db }, parsed.data);
  if (!result.ok) {
    logger.warn("reordering the plan picks failed", { user_id: user.id, count: parsed.data.length, code: result.error });
    return { status: "failed", message: copy.failed };
  }
  revalidatePath("/plan");
  return { status: "moved" };
}
