"use server";

// "Got it" on the CI budget notice (FR-18): any member confirms it, for everyone.
import { requireUser } from "@softure-ai/auth/next";
import { systemClock } from "@softure-ai/core";
import { createLogger } from "@softure-ai/observability";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { confirmThresholds } from "../../../modules/ci-usage/budget.ts";
import { getDatabase } from "../../../src/database.ts";

const logger = createLogger("ci-usage");

const noticeSchema = z.object({ month: z.string().regex(/^\d{4}-\d{2}$/), thresholdUsd: z.coerce.number().positive() });

export async function confirmCiBudgetAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const notice = noticeSchema.safeParse({ month: formData.get("month"), thresholdUsd: formData.get("thresholdUsd") });
  if (!notice.success) {
    return;
  }
  const { db } = await getDatabase();
  const confirmed = await confirmThresholds(db, { ...notice.data, confirmedAt: systemClock.now() });
  if (!confirmed.ok) {
    throw new Error(`confirmCiBudgetAction: confirming the budget notice failed (${confirmed.error})`);
  }
  logger.info("ci budget notice confirmed", { user_id: user.id, month: notice.data.month, threshold_usd: notice.data.thresholdUsd });
  revalidatePath("/", "layout");
}
