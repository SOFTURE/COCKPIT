// The watched project a Monitoring route's address names, shared by the route files: its key, or null when the address
// is not a repository name or the project is not watched.
import "server-only";
import { parseRepositoryAddress } from "../forge/repository-name.ts";
import { loadWatchedRepositories } from "../projects/load-repositories.ts";

export interface ProjectAddress {
  readonly owner: string;
  readonly name: string;
}

export async function findWatchedProjectKey(params: Promise<ProjectAddress>): Promise<string | null> {
  const parsed = parseRepositoryAddress(await params);
  if (!parsed.ok) {
    return null;
  }
  const repository = (await loadWatchedRepositories()).find((candidate) => candidate.key === parsed.value.key);
  return repository?.key ?? null;
}
