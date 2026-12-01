// A project's error count from its logs as the logs adapter stores it (GH-4): the number of ERROR and FATAL records
// in the last 24 hours with a link to them in Grafana Explore, and the reason codes of a query that failed.
import { z } from "zod";

export const LOGS_ADAPTER_ID = "logs";

/** The window the count covers, in hours. */
export const LOG_ERRORS_WINDOW_HOURS = 24;

export const logErrorsSchema = z.object({
  count: z.number().int().nonnegative(),
  windowHours: z.number().int().positive(),
  /** The records in Grafana Explore, built by the scan (only the worker knows `GRAFANA_URL`). */
  exploreUrl: z.url(),
});

export type LogErrors = z.infer<typeof logErrorsSchema>;

export const LOG_ERRORS_UNKNOWN_REASONS = [
  // The backend refused COCKPIT's token.
  "logs_refused",
  // The backend did not answer.
  "logs_unavailable",
  // The backend answered the query with an error (an unknown data source, a query it rejects).
  "logs_query_failed",
  // The backend answered something that is not a query result.
  "logs_invalid_answer",
] as const;

export type LogErrorsUnknownReason = (typeof LOG_ERRORS_UNKNOWN_REASONS)[number];
