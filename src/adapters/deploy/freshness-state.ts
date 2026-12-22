// How fresh a project's release is (RF-1): its last release, its last production deploy, what is merged on the main
// branch but not released, and whether the project deploys itself on merge. Stored inside the deploy adapter's value.
// Null always means "could not be read", never zero.
import { z } from "zod";
import { deployResultSchema } from "./deploy-result.ts";

const isoTime = z.string().min(1);
const count = z.number().int().nonnegative();

export const unreleasedPackageSchema = z.object({
  name: z.string().min(1),
  /** The version in the last release; null for a package added since. */
  released: z.string().min(1).nullable(),
  /** The version on the main branch; null for a package removed since. */
  current: z.string().min(1).nullable(),
});
export type UnreleasedPackage = z.infer<typeof unreleasedPackageSchema>;

export const unreleasedSchema = z.object({
  /** The merged pull requests, without automation and without package updates (those are `packages`). */
  pullRequests: z
    .object({
      count,
      /** The forge listed only a part of the commits. */
      isLowerBound: z.boolean(),
      /** Whether the title of one of the listed ones names a security fix. */
      hasSecurityFix: z.boolean(),
    })
    .nullable(),
  /** The roadmap items whose change was archived since the release; each is a merged pull request too. */
  items: z.object({ count, isLowerBound: z.boolean() }).nullable(),
  /** The SOFTURE packages whose installed version differs from the release's, by name. */
  packages: z.array(unreleasedPackageSchema).nullable(),
});
export type Unreleased = z.infer<typeof unreleasedSchema>;

export const releaseFreshnessSchema = z.object({
  /** A merge deploys the project by itself: a hosting platform, or a deploy workflow that runs on the main branch. */
  autoDeploy: z.boolean(),
  /** The newest production deploy, whatever its result; null when none is known. */
  lastDeploy: z.object({ result: deployResultSchema, at: isoTime }).nullable(),
  release: z.discriminatedUnion("kind", [
    // The forge did not say which release is the latest.
    z.object({ kind: z.literal("unknown") }),
    // No published release (a draft or a prerelease is not one).
    z.object({ kind: z.literal("none") }),
    z.object({
      kind: z.literal("published"),
      tag: z.string().min(1),
      /** Null for a release the forge gave no publication time. */
      publishedAt: isoTime.nullable(),
      unreleased: unreleasedSchema,
    }),
  ]),
});
export type ReleaseFreshness = z.infer<typeof releaseFreshnessSchema>;
