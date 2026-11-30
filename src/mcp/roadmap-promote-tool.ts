// The promote tool's own part (CT-45): its input, the account behind the token, its answer and its refusals. The
// promotion itself is `promoteAndWake` (src/roadmap/promote-and-wake.ts), the roadmap page's rule, never a copy.
import { err, type Result } from "@softure-ai/core";
import type { Queryable } from "@softure-ai/db";
import { z } from "zod";
import type { AppMessages } from "../../messages/index.ts";
import { promoteAndWake, type PromoteAndWakeDependencies, type PromotedAndWoken } from "../roadmap/promote-and-wake.ts";
import type { PromoteErrorCode } from "../roadmap/promote-roadmap.ts";
import { findAnswererName } from "../team/members.ts";

type PromoteToolCopy = AppMessages["mcp"]["tools"]["promoteRoadmap"];

/** The tool's input, its fields described in the app's language. */
export function createPromoteRoadmapInput(copy: PromoteToolCopy) {
  return z.object({
    project: z.string().min(1).max(200).describe(copy.projectInput),
    slug: z.string().min(1).max(200).describe(copy.slugInput),
    item: z.string().min(1).max(40).optional().describe(copy.itemInput),
  });
}

/** The account behind the token could not be read, so nothing was sent. */
export type PromoteAccountError = "mcp.account_unreadable";

export type RoadmapPromoteError = PromoteErrorCode | PromoteAccountError;

/** What the promotion needs from the call; production wires the forge, the loader and the routines once. */
export interface RoadmapPromoteRequest {
  readonly userId: string;
  readonly repository: { readonly key: string; readonly fullName: string };
  readonly slug: string;
  readonly itemId: string | null;
}

export type RoadmapPromoter = (request: RoadmapPromoteRequest) => Promise<Result<PromotedAndWoken, RoadmapPromoteError>>;

/** Looks up who the token's account is, then promotes; an account that cannot be read sends nothing. */
export async function promoteAsAccount(options: {
  readonly db: Queryable;
  readonly deps: PromoteAndWakeDependencies;
  readonly request: RoadmapPromoteRequest;
}): Promise<Result<PromotedAndWoken, RoadmapPromoteError>> {
  const { db, deps, request } = options;
  const name = await findAnswererName(db, request.userId);
  if (!name.ok) {
    return err("mcp.account_unreadable");
  }
  return promoteAndWake(deps, { repository: request.repository, slug: request.slug, itemId: request.itemId, requestedByName: name.value });
}

/** The roadmap page's own wording for every refusal, so both paths say the same. */
export function getPromoteErrorHints(messages: AppMessages): Readonly<Record<RoadmapPromoteError, string>> {
  const errors = messages.roadmapView.promote.errors;
  return {
    "promote.forge_not_configured": errors.forge_not_configured,
    "promote.not_queued": errors.not_queued,
    "promote.item_not_open": errors.item_not_open,
    "promote.label_missing": errors.label_missing,
    "promote.forge_refused": errors.forge_refused,
    "promote.forge_unauthorized": errors.forge_unauthorized,
    "promote.forge_rate_limited": errors.forge_rate_limited,
    "promote.forge_unavailable": errors.forge_unavailable,
    "mcp.account_unreadable": messages.mcp.errors.accountUnreadable,
  };
}

/** What the tool answers: values COCKPIT wrote only, with the roadmap's card numbers after the promotion. */
export function toPromotedAnswer(options: { readonly project: string; readonly itemId: string | null; readonly result: PromotedAndWoken }) {
  const { project, itemId, result } = options;
  const { promotion, wake, loaded } = result;
  const { view } = loaded;
  const known = loaded.promotions.map((open) => ({ item: open.marker.item, issueNumber: open.number, issueUrl: open.url }));
  const openPromotions = known.some((open) => open.issueNumber === promotion.issueNumber)
    ? known
    : [...known, { item: itemId, issueNumber: promotion.issueNumber, issueUrl: promotion.issueUrl }];
  return {
    project,
    slug: view.slug,
    item: itemId,
    issueNumber: promotion.issueNumber,
    issueUrl: promotion.issueUrl,
    alreadyPromoted: promotion.alreadyPromoted,
    // Null when it was promoted already, routines cannot be fired, or the project has no routine set.
    wake: wake === null || wake.noRoutine ? null : wake,
    roadmap: { kind: view.kind, done: view.done, total: view.total, openPromotions },
  };
}
