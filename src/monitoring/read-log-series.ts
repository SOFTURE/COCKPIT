// Reads a project's ERROR and WARN log records per hour (MON-1) with one range query on Grafana's data source query API,
// with the token the health read uses: two refIds in one request, one per level, because the project's logs carry the
// level only as `severity_text` metadata in mixed case, not as a `level` label. Hours without a record are missing from
// Grafana's answer and are filled with 0. Failures carry a code only (NFR-6).
import { requestJson } from "@softure-ai/core";
import { z } from "zod";
import type { GrafanaSource } from "../adapters/observability/grafana-rules.ts";
import { getErrorRecordsSelector, getLogsQueryFailure } from "../adapters/log-errors/read-log-errors.ts";
import { WINDOW_HOURS, type LogSeriesFailure, type LogSeriesPoint, type MonitoringWindow } from "./log-series.ts";

export const HOUR_MS = 3_600_000;

const LEVELS = ["error", "warn"] as const;

type Level = (typeof LEVELS)[number];

const frameSchema = z.looseObject({
  data: z.looseObject({ values: z.array(z.array(z.unknown())) }).optional(),
});

const answerSchema = z.looseObject({
  results: z.record(z.string(), z.looseObject({ error: z.string().optional(), frames: z.array(frameSchema).optional() })),
});

type Frame = z.infer<typeof frameSchema>;

export type LogSeriesRead = { readonly ok: true; readonly points: readonly LogSeriesPoint[] } | { readonly ok: false; readonly kind: LogSeriesFailure };

/** The project's WARN and WARNING records, as the ERROR selector selects errors. */
export function getWarnRecordsSelector(namespace: string): string {
  return `{service_namespace=${JSON.stringify(namespace)}} | severity_text=~"(?i)warn|warning"`;
}

/** The hourly count of one selector, every stream summed into one series. */
function getHourlyExpression(selector: string): string {
  return `sum(count_over_time(${selector} [1h]))`;
}

/** The last full hour boundary at or before `now`: the window's last point. */
export function getWindowEnd(now: Date): number {
  return Math.floor(now.getTime() / HOUR_MS) * HOUR_MS;
}

/** The body of `POST /api/ds/query` that counts a project's ERROR and WARN records per hour over the window. */
export function getLogSeriesQueryBody(datasourceUid: string, namespace: string, window: MonitoringWindow, now: Date) {
  const end = getWindowEnd(now);
  const start = end - (WINDOW_HOURS[window] - 1) * HOUR_MS;
  const selectors: Readonly<Record<Level, string>> = { error: getErrorRecordsSelector(namespace), warn: getWarnRecordsSelector(namespace) };
  return {
    queries: LEVELS.map((level) => ({
      refId: level,
      datasource: { uid: datasourceUid },
      expr: getHourlyExpression(selectors[level]),
      queryType: "range",
      step: "1h",
      intervalMs: HOUR_MS,
      maxDataPoints: WINDOW_HOURS[window],
    })),
    from: String(start),
    to: String(end),
  };
}

/**
 * One level's counts per hour: every frame's time column (the first) against its value column (the last), each time
 * rounded down to its hour and summed into that hour. Null when a time or a count is not a number.
 */
function readHourlyCounts(frames: readonly Frame[]): Map<number, number> | null {
  const counts = new Map<number, number>();
  for (const frame of frames) {
    const values = frame.data?.values ?? [];
    const times = values[0] ?? [];
    const numbers = values.length > 1 ? (values.at(-1) ?? []) : [];
    for (const [index, time] of times.entries()) {
      const value = numbers[index];
      if (typeof time !== "number" || typeof value !== "number" || !Number.isFinite(time) || !Number.isFinite(value) || value < 0) {
        return null;
      }
      const hour = Math.floor(time / HOUR_MS) * HOUR_MS;
      counts.set(hour, (counts.get(hour) ?? 0) + Math.round(value));
    }
  }
  return counts;
}

/** The window's hourly points, oldest first, ending at `end`; an hour Grafana did not answer counts 0. */
export function toHourlyPoints(counts: Readonly<Record<Level, ReadonlyMap<number, number>>>, end: number, hours: number): LogSeriesPoint[] {
  return Array.from({ length: hours }, (_, index) => {
    const at = end - (hours - 1 - index) * HOUR_MS;
    return { at, error: counts.error.get(at) ?? 0, warn: counts.warn.get(at) ?? 0 };
  });
}

export async function queryLogSeries(options: {
  readonly source: GrafanaSource;
  readonly datasourceUid: string;
  readonly namespace: string;
  readonly window: MonitoringWindow;
  readonly now: Date;
}): Promise<LogSeriesRead> {
  const { source, datasourceUid, namespace, window, now } = options;
  const root = source.url.replace(/\/+$/, "");
  const result = await requestJson({
    url: `${root}/api/ds/query`,
    method: "POST",
    headers: { Accept: "application/json", Authorization: `Bearer ${source.token}` },
    body: getLogSeriesQueryBody(datasourceUid, namespace, window, now),
    schema: answerSchema,
    fetch: source.fetch,
  });
  if (!result.ok) {
    return { ok: false, kind: getLogsQueryFailure(result) };
  }
  const counts: Partial<Record<Level, Map<number, number>>> = {};
  for (const level of LEVELS) {
    const answer = result.value?.results[level];
    if (answer === undefined) {
      return { ok: false, kind: "invalid_answer" };
    }
    if (answer.error !== undefined && answer.error !== "") {
      return { ok: false, kind: "query_failed" };
    }
    const levelCounts = readHourlyCounts(answer.frames ?? []);
    if (levelCounts === null) {
      return { ok: false, kind: "invalid_answer" };
    }
    counts[level] = levelCounts;
  }
  const { error = new Map(), warn = new Map() } = counts;
  return { ok: true, points: toHourlyPoints({ error, warn }, getWindowEnd(now), WINDOW_HOURS[window]) };
}
