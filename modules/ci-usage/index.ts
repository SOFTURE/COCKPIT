// COCKPIT's ci-usage module: the billed CI jobs of every watched project this month, the runner provider's invoice and
// the budget thresholds passed (FR-18), in its own schema.
import { defineModule, resolveMigrationsDir } from "@softure-ai/core";
import { checkCiUsage } from "./health.ts";

export const ciUsage = defineModule({
  manifest: {
    id: "ci-usage",
    version: "0.1.0",
    dependsOn: { projects: "^0.1.0" },
    dbSchema: "ci_usage",
    tables: ["runs", "jobs", "coverage", "invoices", "thresholds"],
    env: [],
    switches: [],
    routes: {},
    mount: [],
    privacy: { exports: false, deletes: false },
    runtimes: ["node"],
  },
  // The app's dictionaries in messages/ hold every text.
  messages: { en: {} },
  migrations: { dir: resolveMigrationsDir(import.meta.url, "./migrations/") },
  health: checkCiUsage,
});
