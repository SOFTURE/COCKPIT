// One promotion, however it is ordered (the roadmap page's Promote button or the assistant's `promote_roadmap`): the
// roadmap is read again now, promoted through `promoteRoadmap`, and the project's routines are fired for a new issue
// (CT-10). Both callers call this function; neither keeps a copy of any step.
import { err, ok, type Result } from "@softure-ai/core";
import type { ForgeClient } from "../forge/client.ts";
import { wakeAfterIssue, type WakeDependencies, type WakeSummary } from "../routines/wake-issue.ts";
import type { LoadedRoadmapView } from "./load-roadmap-view.ts";
import { promoteRoadmap, type PromoteErrorCode, type Promotion } from "./promote-roadmap.ts";

export interface PromoteAndWakeDependencies {
  readonly client: ForgeClient | null;
  /** The roadmap as the project has it now (the roadmap page's loader); null for an unknown slug. */
  readonly readRoadmap: (repositoryKey: string, slug: string) => Promise<LoadedRoadmapView | null>;
  /** Called only once a new issue exists, so a repeat never builds them; null where routines cannot be fired. */
  readonly getWake: () => Promise<WakeDependencies | null>;
}

export interface PromoteAndWakeRequest {
  /** The watched repository, its key and `owner/name`. */
  readonly repository: { readonly key: string; readonly fullName: string };
  readonly slug: string;
  /** The item to promote; null promotes the whole roadmap. */
  readonly itemId: string | null;
  /** The requester as people read it, named in the issue (FR-16). */
  readonly requestedByName: string;
}

export interface PromotedAndWoken {
  readonly promotion: Promotion;
  /** The fires of the new issue; null when it was promoted already, or no routine could be fired. */
  readonly wake: WakeSummary | null;
  /** The roadmap as it was read for this promotion (its promotions from before it). */
  readonly loaded: LoadedRoadmapView;
}

export async function promoteAndWake(deps: PromoteAndWakeDependencies, request: PromoteAndWakeRequest): Promise<Result<PromotedAndWoken, PromoteErrorCode>> {
  const { repository, slug } = request;
  // The roadmap is read again now: the item must still be open in the file the project has today.
  const loaded = await deps.readRoadmap(repository.key, slug);
  if (loaded === null) {
    return err("promote.not_queued");
  }
  const result = await promoteRoadmap({
    client: deps.client,
    fullName: repository.fullName,
    view: loaded.view,
    itemId: request.itemId,
    requestedByName: request.requestedByName,
  });
  if (!result.ok) {
    return result;
  }
  const promotion = result.value;
  // The issue exists first; its fires show on the project's Routines tab with a Retry (CT-10).
  const wake = promotion.alreadyPromoted
    ? null
    : await wakeAfterIssue(await deps.getWake(), {
        repositoryKey: repository.key,
        fullName: repository.fullName,
        number: promotion.issueNumber,
        url: promotion.issueUrl,
        title: promotion.issueTitle,
      });
  return ok({ promotion, wake, loaded });
}
