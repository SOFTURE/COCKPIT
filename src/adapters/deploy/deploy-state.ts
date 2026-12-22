// A project's deploy state as the deploy adapter reads it (FR-17): the version running in production and the last
// deploy with its result and verification, or the hosting platform that deploys it; and the reason codes of a source
// that failed.
import { z } from "zod";
import { deployResultSchema } from "./deploy-result.ts";
import { releaseFreshnessSchema } from "./freshness-state.ts";

export type { DeployResult } from "./deploy-result.ts";

export const DEPLOY_ADAPTER_ID = "deploy";

/** The deploy workflow `softure-deploy init` writes (server and Cloudflare templates alike). */
export const DEPLOY_WORKFLOW_FILE = "deploy.yml";

const isoTime = z.string().min(1);

export const verifyResultSchema = z.enum(["passed", "failed", "skipped", "cancelled"]);
export type VerifyResult = z.infer<typeof verifyResultSchema>;

export const deployPlatformSchema = z.object({
  /** The hosting platform's name, from the bot that wrote the forge deployment (`Vercel`, or the login); null unnamed. */
  name: z.string().min(1).nullable(),
  /** The live deployment's address on the platform; null when its status names none. */
  siteUrl: z.string().min(1).nullable(),
});
export type DeployPlatform = z.infer<typeof deployPlatformSchema>;

/** The last run of the deploy workflow, or the platform's last production deployment. */
export const lastDeploySchema = z.object({
  result: deployResultSchema,
  /** The release tag the run deployed; null when neither the run nor a release report names it. */
  version: z.string().min(1).nullable(),
  /** The verification of the release; null when no release report names it. */
  verify: verifyResultSchema.nullable(),
  /** The server step a failed deploy stopped at (`migrate`), from the release report. */
  failedStep: z.string().min(1).nullable(),
  url: z.string().min(1),
  at: isoTime,
});
export type LastDeploy = z.infer<typeof lastDeploySchema>;

export const deployStateSchema = z.object({
  /** The newest version known to run in production; null when no successful production deploy is known. */
  production: z.object({ version: z.string().min(1), at: isoTime }).nullable(),
  /** Null for a project without a deploy source (a library): only its `freshness` is known. */
  last: lastDeploySchema.nullable(),
  /**
   * What waits for the next deploy (CT-2). Optional: reads stored before it existed lack it, and they still show.
   * Null when nothing of it could be read.
   */
  waiting: z
    .object({
      /** The newest published release's tag; null when the project has none or its releases are unreadable. */
      release: z.string().min(1).nullable(),
      /** The pull requests merged into the main branch since that release; null when unknown or without a release. */
      merged: z.object({ count: z.number().int().nonnegative(), isLowerBound: z.boolean() }).nullable(),
      /**
       * The secrets the compose file on the main branch requires that it did not at the deployed tag (`since`); null
       * without a known production tag or when a compose file cannot be read.
       */
      secrets: z.object({ since: z.string().min(1), added: z.array(z.string().min(1)) }).nullable(),
    })
    .nullable()
    .optional(),
  /**
   * Set when a hosting platform deploys the project through its git integration (no deploy workflow): the state comes
   * from the forge's deployments, versions are short commits, and nothing waits for a release. Optional: reads stored
   * before it existed lack it.
   */
  platform: deployPlatformSchema.optional(),
  /** How fresh the last release is (RF-1). Optional: reads stored before it existed lack it. */
  freshness: releaseFreshnessSchema.optional(),
});

export type DeployState = z.infer<typeof deployStateSchema>;

/** The state of a project with a deploy source, as the deploy screens show it. */
export type ShownDeployState = DeployState & { readonly last: LastDeploy };

export const DEPLOY_UNKNOWN_REASONS = [
  // The deploy workflow's runs could not be read from the forge.
  "runs_unreadable",
  // The forge answered something that is not a list of runs.
  "runs_invalid",
  // The forge deployments a hosting platform wrote could not be read.
  "deployments_unreadable",
  // The forge answered something that is not a list of deployments or their statuses.
  "deployments_invalid",
] as const;

export type DeployUnknownReason = (typeof DEPLOY_UNKNOWN_REASONS)[number];
