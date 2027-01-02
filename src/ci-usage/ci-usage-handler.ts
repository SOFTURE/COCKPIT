// The CI usage pass as a job: on the scan's period, and with "Scan now".
import { defineJobHandler, failJob } from "@softure-ai/jobs";
import { z } from "zod";
import type { ForgeClient } from "../forge/client.ts";
import type { CiUsageSettings } from "./ci-usage-settings.ts";
import { measureCiUsage } from "./measure-ci-usage.ts";
import type { UbicloudAccess } from "./read-ubicloud-invoice.ts";

export interface CiUsageHandlerOptions {
  readonly getClient: () => ForgeClient | null;
  readonly settings: CiUsageSettings;
  readonly getUbicloudAccess: () => UbicloudAccess | null;
}

export function createCiUsageHandler({ getClient, settings, getUbicloudAccess }: CiUsageHandlerOptions) {
  return defineJobHandler({
    payload: z.object({}).loose(),
    run: async (_payload, { db, clock }) => {
      const client = getClient();
      return client === null ? failJob("ci_usage.forge_not_configured", { expected: true }) : measureCiUsage({ db, clock, client, settings, ubicloud: getUbicloudAccess() });
    },
  });
}
