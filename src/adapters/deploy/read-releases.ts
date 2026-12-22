// The project's newest releases: their tags name what a run deployed, their bodies keep the deployment history.
import { z } from "zod";
import type { ForgeClient } from "../../forge/client.ts";
import type { AdapterProject } from "../contract.ts";

/** Releases read per project and scan: one short page, newest first. */
const RELEASES_PAGE = 20;

const releasesSchema = z.array(z.object({ tag_name: z.string(), body: z.string().nullable().optional() }));
export type Release = z.infer<typeof releasesSchema>[number];

/** The newest releases; empty when they cannot be read (the runs still answer). */
export async function getReleases(client: ForgeClient, project: AdapterProject): Promise<Release[]> {
  const path = `/repos/${encodeURIComponent(project.owner)}/${encodeURIComponent(project.name)}/releases?per_page=${String(RELEASES_PAGE)}`;
  const answer = await client.getJson(path, releasesSchema);
  return answer.ok ? answer.value : [];
}
