// The packages a project's `package-lock.json` installs at one ref, read from the forge: the packages adapter reads the
// main branch, the release freshness also the last release's tag.
import { z } from "zod";
import type { ForgeClient, ForgeRead } from "../../forge/client.ts";
import type { AdapterProject } from "../contract.ts";

export const LOCKFILE = "package-lock.json";

/** By install path (`node_modules/<name>`); a workspace link has no version. */
export type LockedPackages = Readonly<Record<string, { readonly version?: string }>>;

const lockfileSchema = z.object({ packages: z.record(z.string(), z.object({ version: z.string().optional() }).loose()).optional() }).loose();

export async function readLockfile(client: ForgeClient, project: AdapterProject, ref: string): Promise<ForgeRead<LockedPackages>> {
  const file = await client.getJsonFile(project.owner, project.name, LOCKFILE, ref);
  if (!file.ok) {
    return file;
  }
  const lockfile = lockfileSchema.safeParse(file.value);
  return lockfile.success ? { ok: true, value: lockfile.data.packages ?? {} } : { ok: false, kind: "invalid_answer" };
}
