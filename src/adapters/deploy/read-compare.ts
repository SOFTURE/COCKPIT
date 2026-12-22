// What the main branch has that a release's tag has not (the compare API): one forge read per project and scan. The
// forge lists at most 250 commits and 300 files of it, so both lists can be cut short.
import { z } from "zod";
import type { ForgeClient, ForgeRead } from "../../forge/client.ts";
import type { AdapterProject } from "../contract.ts";

/** The most files the forge lists in one comparison: a list this long may be cut short. */
export const COMPARE_FILES_LIMIT = 300;

const comparedFileSchema = z.object({
  filename: z.string(),
  status: z.string(),
  previous_filename: z.string().optional(),
  /** Left out for a binary or a very large change, and for a move without an edit. */
  patch: z.string().optional(),
});
export type ComparedFile = z.infer<typeof comparedFileSchema>;

const compareSchema = z.object({
  ahead_by: z.number().int().nonnegative(),
  /** Commits of the tag the main branch does not have; 0 for a tag cut from it. */
  behind_by: z.number().int().nonnegative().optional(),
  commits: z.array(z.object({ sha: z.string(), commit: z.object({ message: z.string() }), parents: z.array(z.object({ sha: z.string() })) })),
  files: z.array(comparedFileSchema).optional(),
});
export type Compare = z.infer<typeof compareSchema>;

export function readCompare(client: ForgeClient, project: AdapterProject, tag: string): Promise<ForgeRead<Compare>> {
  const base = `/repos/${encodeURIComponent(project.owner)}/${encodeURIComponent(project.name)}`;
  return client.getJson(`${base}/compare/${encodeURIComponent(tag)}...${encodeURIComponent(project.branch)}`, compareSchema);
}

/**
 * Whether the comparison proves that a file is the same at the tag and on the main branch: the tag is part of the main
 * branch, every changed file is listed, and this one is not among them.
 */
export function isFileUnchanged(compare: ForgeRead<Compare>, path: string): boolean {
  if (!compare.ok || compare.value.behind_by !== 0) {
    return false;
  }
  const { files } = compare.value;
  return files !== undefined && files.length < COMPARE_FILES_LIMIT && !files.some((file) => file.filename === path || file.previous_filename === path);
}
