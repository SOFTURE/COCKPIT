// A project's health as the observability adapter reads it: healthy, or unhealthy with the titles of its firing
// alert rules; and the reason codes of a source that failed.
import { z } from "zod";

export const OBSERVABILITY_ADAPTER_ID = "observability";

/** How the project's alert folder was found: set by hand on its Settings, its rules file at a known path, or its name. */
export const healthSourceSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("set"), folderUid: z.string().min(1) }),
  z.object({ kind: z.literal("file"), path: z.string().min(1) }),
  z.object({ kind: z.literal("name") }),
]);

/** Where the health was read: optional, because reads stored before GH-1 carry none until the next scan. */
export const healthOriginSchema = z.object({
  source: healthSourceSchema,
  folderTitle: z.string().min(1),
  /** The folder's uid, the key the projects' logs carry as `service_namespace` (GH-4); absent in reads before GH-4. */
  folderUid: z.string().min(1).optional(),
  /** The folder's alert list in Grafana, built by the scan (only the worker knows `GRAFANA_URL`). */
  alertsUrl: z.url(),
});

export const projectHealthSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("healthy"), rules: z.number().int().nonnegative(), origin: healthOriginSchema.optional() }),
  z.object({ kind: z.literal("unhealthy"), firing: z.array(z.string()).min(1), origin: healthOriginSchema.optional() }),
]);

export type HealthSource = z.infer<typeof healthSourceSchema>;
export type HealthOrigin = z.infer<typeof healthOriginSchema>;
export type ProjectHealth = z.infer<typeof projectHealthSchema>;

export const HEALTH_UNKNOWN_REASONS = [
  // The project's rules file could not be read from the forge.
  "rules_unreadable",
  // The rules file is not a valid `softure-observability` rules file.
  "rules_invalid",
  // The backend refused COCKPIT's token.
  "backend_refused",
  // The backend did not answer.
  "backend_unavailable",
  // The backend answered something that is not a rules list.
  "backend_invalid_answer",
  // The folder its rules file names holds no rule in the backend: the file was never applied.
  "rules_not_applied",
  // The folder an admin set by hand holds no rule in the backend (GH-2).
  "folder_empty",
] as const;

export type HealthUnknownReason = (typeof HEALTH_UNKNOWN_REASONS)[number];
