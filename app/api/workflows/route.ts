// The watched projects' active workflows for the Actions page's Run form, read by the form itself once it is on screen
// (src/shell/use-client-read.ts), so the page and every link of the app answer at once while the forge is read. The
// listing is cached per set of projects (load-cached-workflow-listing.ts). Signed-in users only.
import { getCurrentUser } from "@softure-ai/auth/next";
import { loadCachedWorkflowListing } from "../../../src/broadcast/load-cached-workflow-listing.ts";
import type { WorkflowListingAnswer } from "../../../src/broadcast/workflow-listing-route.ts";
import { loadWatchedRepositories } from "../../../src/projects/load-repositories.ts";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const user = await getCurrentUser();
  if (user === null) {
    return Response.json({ error: "auth.unauthorized" }, { status: 401 });
  }
  const answer: WorkflowListingAnswer = { projects: await loadCachedWorkflowListing(await loadWatchedRepositories()) };
  return Response.json(answer, { headers: { "cache-control": "no-store" } });
}
