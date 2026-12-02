// The Monitoring tab's chart (MON-1): a project's ERROR and WARN log records per hour over a window, as the series route
// answers it to the browser. Only counts and codes cross the network: never Grafana's URL, token or answer (NFR-6).
import { z } from "zod";

export const MONITORING_WINDOWS = ["24h", "7d"] as const;

export type MonitoringWindow = (typeof MONITORING_WINDOWS)[number];

/** The window shown when the address names none (or one that does not exist). */
export const DEFAULT_MONITORING_WINDOW: MonitoringWindow = "24h";

/** The query parameter that keeps the window in the address. */
export const MONITORING_WINDOW_PARAM = "window";

/** How many hourly points each window draws. */
export const WINDOW_HOURS: Readonly<Record<MonitoringWindow, number>> = { "24h": 24, "7d": 168 };

/** The window the address asks for, or the default. */
export function parseMonitoringWindow(value: unknown): MonitoringWindow {
  return (MONITORING_WINDOWS as readonly unknown[]).includes(value) ? (value as MonitoringWindow) : DEFAULT_MONITORING_WINDOW;
}

export const LOG_SERIES_FAILURES = ["refused", "unavailable", "query_failed", "invalid_answer"] as const;

export type LogSeriesFailure = (typeof LOG_SERIES_FAILURES)[number];

const pointSchema = z.object({
  /** The end of the hour the counts cover, epoch milliseconds. */
  at: z.number().int(),
  error: z.number().int().nonnegative(),
  warn: z.number().int().nonnegative(),
});

export type LogSeriesPoint = z.infer<typeof pointSchema>;

/** The route's answer: the points, a failure code, no folder to read, or no logs data source configured. */
export const logSeriesAnswerSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("series"),
    window: z.enum(MONITORING_WINDOWS),
    /** When the server read Grafana, epoch milliseconds: the tab's "Updated" time. */
    readAt: z.number().int(),
    points: z.array(pointSchema),
  }),
  z.object({ kind: z.literal("failed"), reason: z.enum(LOG_SERIES_FAILURES) }),
  z.object({ kind: z.literal("no_folder") }),
  z.object({ kind: z.literal("logs_not_configured") }),
]);

export type LogSeriesAnswer = z.infer<typeof logSeriesAnswerSchema>;

/** True when no record was logged in the whole window. */
export function isQuietWindow(points: readonly LogSeriesPoint[]): boolean {
  return points.every((point) => point.error === 0 && point.warn === 0);
}
