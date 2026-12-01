// The watched projects' workflows for the Actions page's Run form, served by its route (`/api/workflows`, read by the
// form once it is on screen) and kept in a stale-while-revalidate cache per set of projects, so a second visit does
// not wait for the forge. A run reads its picked workflow again before dispatching,
// so a stale list never dispatches a workflow that is gone.
import "server-only";
import { systemClock } from "@softure-ai/core";
import { createLogger } from "@softure-ai/observability";
import { createReadCache, type ReadCache } from "../forge/read-cache.ts";
import { getForgeClient } from "../projects/forge-access.ts";
import { readWorkflowListing } from "./load-workflow-listing.ts";
import type { ProjectWorkflows } from "./workflow-choices.ts";

const logger = createLogger("actions");

/** How long a listing is served before a background read refreshes it. */
export const WORKFLOW_LISTING_FRESH_MS = 2 * 60_000;

type Repository = { readonly key: string; readonly fullName: string };

let cache: ReadCache<ProjectWorkflows[]> | null = null;
/** The repositories of each key, for the cache's reader. */
const repositoriesByKey = new Map<string, readonly Repository[]>();

function getCache(): ReadCache<ProjectWorkflows[]> {
  cache ??= createReadCache({
    read: async (key) => {
      // The client is built per read, so a changed token is used from the next read on.
      const client = getForgeClient();
      const repositories = repositoriesByKey.get(key);
      if (client === null || repositories === undefined) {
        return null;
      }
      const listing = await readWorkflowListing(client, repositories);
      logger.info("workflows listed for a run", { projects: listing.length, unreadable: listing.filter((project) => project.workflows === null).length });
      return listing;
    },
    clock: systemClock,
    freshMs: WORKFLOW_LISTING_FRESH_MS,
    onError: (_key, error) => {
      logger.warn("listing the projects' workflows failed", { error: error instanceof Error ? error.message : "unexpected" });
    },
  });
  return cache;
}

/** Every watched project's active workflows; null when COCKPIT has no forge access or the first read failed. */
export async function loadCachedWorkflowListing(repositories: readonly Repository[]): Promise<ProjectWorkflows[] | null> {
  if (getForgeClient() === null) {
    return null;
  }
  const key = repositories.map((repository) => `${repository.key}=${repository.fullName}`).join("\n");
  repositoriesByKey.set(key, repositories);
  return getCache().get(key);
}
