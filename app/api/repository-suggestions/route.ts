// The repositories the access tokens can read, minus the watched ones, for the Repository field on Settings, read by
// the field once it is on screen (src/shell/use-client-read.ts), so Settings and every link answer at once while the
// forge lists them. Served from the list's cache (load-repository-suggestions.ts). Admins only: a teammate's visit
// asks the forge nothing (FR-16).
import { ADMIN_ROLE } from "@softure-ai/auth";
import { authorizeRole } from "@softure-ai/auth/next";
import { loadWatchedRepositories } from "../../../src/projects/load-repositories.ts";
import { loadRepositorySuggestions } from "../../../src/projects/load-repository-suggestions.ts";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const admin = await authorizeRole(ADMIN_ROLE);
  if (!admin.ok) {
    return Response.json({ error: "auth.forbidden" }, { status: 403 });
  }
  return Response.json(await loadRepositorySuggestions(await loadWatchedRepositories()), { headers: { "cache-control": "no-store" } });
}
