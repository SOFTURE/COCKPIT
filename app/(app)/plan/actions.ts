"use server";

// The Board's moves (PL-2): a signed-in member moves a card between Backlog and Next, or puts Next in a new order. The
// pick is COCKPIT's own record, shared by the team (FR-16), never a write to a watched repository. Sending the picks to
// work (PL-3) is the one write: each pick becomes its project's cockpit issue through the roadmap page's promotion.
import { requireUser } from "@softure-ai/auth/next";
import { err, errorLogLabel, ok, systemClock } from "@softure-ai/core";
import { createLogger } from "@softure-ai/observability";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fillMessage, getMessages } from "../../../messages/index.ts";
import config from "../../../softure.config.ts";
import { getDatabase } from "../../../src/database.ts";
import { movePlanItem, NOT_PICKABLE, pickPlanItems, PLAN_MOVE_TARGETS, reorderPlanItems } from "../../../src/plan/move-plan-item.ts";
import type { PlanMoveState } from "../../../src/plan/plan-move-state.ts";
import { getPickKey } from "../../../src/plan/plan-picks.ts";
import { sendPicks, type PickSendResult } from "../../../src/plan/send-picks.ts";
import type { PickSendRow, SendPicksState } from "../../../src/plan/send-picks-state.ts";
import { getForgeClient } from "../../../src/projects/forge-access.ts";
import { loadWatchedRepositories } from "../../../src/projects/load-repositories.ts";
import { loadRoadmapView } from "../../../src/roadmap/load-roadmap-view.ts";
import { promoteAndWake } from "../../../src/roadmap/promote-and-wake.ts";
import type { PromoteErrorCode } from "../../../src/roadmap/promote-roadmap.ts";
import { getWakeDependencies } from "../../../src/routines/wake-access.ts";
import { getAnswererName } from "../../../src/team/answerer-name.ts";

const logger = createLogger("plan");

const pickSchema = z.object({
  repositoryKey: z.string().min(1).max(200),
  roadmapSlug: z.string().min(1).max(200),
  itemId: z.string().min(1).max(40),
});

// `order`: Next's shown order once a pick dropped into a place sits in it (BD-1).
const moveSchema = z.object({ pick: pickSchema, to: z.enum(PLAN_MOVE_TARGETS), order: z.array(pickSchema).min(1).max(500).optional() });

const reorderSchema = z.array(pickSchema).min(1).max(500);

// A whole roadmap dragged into Next: its Backlog items, and Next's shown order once they sit in it.
const pickRoadmapSchema = z.object({ picks: z.array(pickSchema).min(1).max(200), order: z.array(pickSchema).min(1).max(500) });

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

export async function pickPlanRoadmapAction(input: unknown): Promise<PlanMoveState> {
  const user = await requireUser();
  const copy = getMessages(config.locale).plan.move;
  const parsed = pickRoadmapSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "failed", message: copy.invalid };
  }
  const { db } = await getDatabase();
  const result = await pickPlanItems({ db, clock: systemClock }, { ...parsed.data, memberId: user.id, memberName: getAnswererName(user) });
  if (!result.ok) {
    if (result.error === NOT_PICKABLE) {
      return { status: "failed", message: copy.notPickable };
    }
    logger.warn("picking a whole roadmap failed", { user_id: user.id, count: parsed.data.picks.length, code: result.error });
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

const sendSchema = z.array(pickSchema).min(1).max(100);

/** The message key of each failure; the dictionary must hold every one, or this does not type-check. */
type PromoteErrorKey = PromoteErrorCode extends `promote.${infer Key}` ? Key : never;

export async function sendPlanPicksAction(input: unknown): Promise<SendPicksState> {
  const user = await requireUser();
  const messages = getMessages(config.locale);
  const copy = messages.plan.send;
  const parsed = sendSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "failed", message: copy.invalid };
  }
  const { db } = await getDatabase();
  const repositories = await loadWatchedRepositories();
  const client = getForgeClient();
  const requestedByName = getAnswererName(user);
  let results: PickSendResult[];
  try {
    results = await sendPicks(
      {
        db,
        clock: systemClock,
        promote: async (pick) => {
          const repository = repositories.find((candidate) => candidate.key === pick.repositoryKey);
          if (repository === undefined) {
            return err("promote.not_queued");
          }
          const promoted = await promoteAndWake(
            { client, readRoadmap: (_key, slug) => loadRoadmapView(repository, slug), getWake: getWakeDependencies },
            { repository, slug: pick.roadmapSlug, itemId: pick.itemId, requestedByName },
          );
          return promoted.ok ? ok(promoted.value.promotion) : promoted;
        },
      },
      parsed.data,
    );
  } catch (error) {
    logger.error("sending plan picks failed", { user_id: user.id, count: parsed.data.length, error: errorLogLabel(error) });
    revalidatePath("/plan");
    return { status: "failed", message: copy.failed };
  }
  revalidatePath("/plan");
  return { status: "done", results: results.map((result): PickSendRow => toRow(result, messages)) };
}

function toRow(result: PickSendResult, messages: ReturnType<typeof getMessages>): PickSendRow {
  const key = getPickKey(result.pick);
  if (result.status === "failed") {
    // Every code starts with `promote.` (PromoteErrorCode); the roadmap page's words, so a failure reads the same.
    const code = result.code.slice("promote.".length) as PromoteErrorKey;
    return { key, status: "failed", message: messages.roadmapView.promote.errors[code] };
  }
  const template = result.status === "sent" ? messages.plan.send.sent : messages.plan.send.alreadySent;
  return { key, status: result.status, message: fillMessage(template, { number: result.issueNumber }), issueUrl: result.issueUrl };
}
