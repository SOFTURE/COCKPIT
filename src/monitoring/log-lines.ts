// The Monitoring tab's log lines (MON-2): a project's last ERROR and WARN log lines over the chart's window, newest
// first, as the lines route answers them to the browser. Only the lines, a link and codes cross the network: never
// Grafana's token or its raw answer (NFR-6).
import { z } from "zod";
import { LOG_SERIES_FAILURES, MONITORING_WINDOWS } from "./log-series.ts";

/** How many lines the section shows at most. */
export const LOG_LINES_LIMIT = 50;

/** The longest message the route sends; a longer one is cut and marked so. */
export const LOG_LINE_MAX_LENGTH = 2_000;

export const LOG_LINE_LEVELS = ["error", "warn"] as const;

export type LogLineLevel = (typeof LOG_LINE_LEVELS)[number];

const lineSchema = z.object({
  /** Grafana's id of the line, unique within the answer. */
  id: z.string(),
  /** When the line was logged, epoch milliseconds. */
  at: z.number().int(),
  level: z.enum(LOG_LINE_LEVELS),
  /** The service that logged it (`service_name`), or null when the line carries none. */
  service: z.string().nullable(),
  message: z.string(),
  /** True when the message was longer than LOG_LINE_MAX_LENGTH and the end was cut. */
  isCut: z.boolean(),
});

export type LogLine = z.infer<typeof lineSchema>;

/** The route's answer: the lines and their Explore link, a failure code, no folder to read, or no logs data source. */
export const logLinesAnswerSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("lines"),
    window: z.enum(MONITORING_WINDOWS),
    /** When the server read Grafana, epoch milliseconds. */
    readAt: z.number().int(),
    /** The same lines in Grafana Explore, on the same selector and window. */
    exploreUrl: z.url(),
    lines: z.array(lineSchema).max(LOG_LINES_LIMIT),
  }),
  z.object({ kind: z.literal("failed"), reason: z.enum(LOG_SERIES_FAILURES) }),
  z.object({ kind: z.literal("no_folder") }),
  z.object({ kind: z.literal("logs_not_configured") }),
]);

export type LogLinesAnswer = z.infer<typeof logLinesAnswerSchema>;
