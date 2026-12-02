// Sending the owner's picks to work (PL-3): each pick becomes its project's cockpit issue through the one promotion
// path (`promoteAndWake`, injected as `promote`), one after another. A pick that became an issue (now, or earlier and
// still open) leaves Next: its issue is recorded in the project's stored read, so the board places the item in Sent at
// once, and the pick is deleted. A failed pick stays in Next with its reason, and the others still go.
import type { Clock, Result } from "@softure-ai/core";
import type { Queryable } from "@softure-ai/db";
import { createLogger } from "@softure-ai/observability";
import { deletePlanPick } from "../../modules/projects/plan-picks.ts";
import { addStoredIssue } from "../../modules/projects/reads.ts";
import type { PromoteErrorCode, Promotion } from "../roadmap/promote-roadmap.ts";
import { formatPromotionMarker } from "../roadmap/promotion-marker.ts";
import type { PickRef } from "./plan-picks.ts";

const logger = createLogger("plan");

export interface SendPicksDependencies {
  readonly db: Queryable;
  readonly clock: Clock;
  /** One item's promotion, the roadmap page's own (`promoteAndWake`, routines fired for a new issue). */
  readonly promote: (pick: PickRef) => Promise<Result<Promotion, PromoteErrorCode>>;
}

export type PickSendResult =
  | { readonly pick: PickRef; readonly status: "sent" | "already_sent"; readonly issueNumber: number; readonly issueUrl: string }
  | { readonly pick: PickRef; readonly status: "failed"; readonly code: PromoteErrorCode };

async function settleSent(deps: SendPicksDependencies, pick: PickRef, promotion: Promotion): Promise<void> {
  // The issue's body carries the promotion marker; the board needs nothing more to place the item in Sent.
  const recorded = await addStoredIssue(deps.db, pick.repositoryKey, {
    number: promotion.issueNumber,
    title: promotion.issueTitle,
    body: formatPromotionMarker({ roadmap: pick.roadmapSlug, item: pick.itemId }),
    url: promotion.issueUrl,
    createdAt: deps.clock.now().toISOString(),
  });
  if (!recorded.ok) {
    // The next scan stores the forge's list with this issue; until then the pick below keeps the item in Next.
    logger.warn("recording a sent pick's issue failed", { code: recorded.error });
    return;
  }
  const removed = await deletePlanPick(deps.db, pick);
  if (!removed.ok) {
    // A pick whose item is in Sent is dropped as stale on the next board read.
    logger.warn("clearing a sent pick failed", { code: removed.error });
  }
}

/** Sends the picks in the order given, one after another; one result per pick, in the same order. */
export async function sendPicks(deps: SendPicksDependencies, picks: readonly PickRef[]): Promise<PickSendResult[]> {
  const results: PickSendResult[] = [];
  for (const pick of picks) {
    // One after another: each promotion reads its roadmap and the project's issues afresh.
    const promoted = await deps.promote(pick);
    if (!promoted.ok) {
      results.push({ pick, status: "failed", code: promoted.error });
      continue;
    }
    await settleSent(deps, pick, promoted.value);
    const { issueNumber, issueUrl, alreadyPromoted } = promoted.value;
    results.push({ pick, status: alreadyPromoted ? "already_sent" : "sent", issueNumber, issueUrl });
  }
  return results;
}
