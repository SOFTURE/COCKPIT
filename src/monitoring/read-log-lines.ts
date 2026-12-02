// Reads a project's last ERROR and WARN log lines (MON-2) with one log query on Grafana's data source query API, with
// the token the health read uses: newest first, at most LOG_LINES_LIMIT, over the chart's window. The answer's frames
// are columns aligned with their schema's fields, read by name: `labels`, `Time`, `Line`, `id` (Grafana's legacy log
// frame) or `labels`, `timestamp`, `body`, `id` (its data-plane log frame). Failures carry a code only (NFR-6).
import { requestJson } from "@softure-ai/core";
import { z } from "zod";
import type { GrafanaSource } from "../adapters/observability/grafana-rules.ts";
import { getLogsQueryFailure } from "../adapters/log-errors/read-log-errors.ts";
import { LOG_LINE_MAX_LENGTH, LOG_LINES_LIMIT, type LogLine, type LogLineLevel } from "./log-lines.ts";
import { WINDOW_HOURS, type LogSeriesFailure, type MonitoringWindow } from "./log-series.ts";
import { HOUR_MS } from "./read-log-series.ts";

const REF_ID = "lines";

const frameSchema = z.looseObject({
  schema: z.looseObject({ fields: z.array(z.looseObject({ name: z.string() })) }).optional(),
  data: z.looseObject({ values: z.array(z.array(z.unknown())) }).optional(),
});

const answerSchema = z.looseObject({
  results: z.record(z.string(), z.looseObject({ error: z.string().nullish(), frames: z.array(frameSchema).optional() })),
});

type Frame = z.infer<typeof frameSchema>;

const labelsSchema = z.record(z.string(), z.unknown());

export type LogLinesRead = { readonly ok: true; readonly lines: readonly LogLine[] } | { readonly ok: false; readonly kind: LogSeriesFailure };

/** The project's ERROR, FATAL, WARN and WARNING records, case-insensitively: both levels the chart counts. */
export function getLogLinesSelector(namespace: string): string {
  return `{service_namespace=${JSON.stringify(namespace)}} | severity_text=~"(?i)error|fatal|warn|warning"`;
}

/** The body of `POST /api/ds/query` that reads the window's newest lines of both levels. */
export function getLogLinesQueryBody(datasourceUid: string, namespace: string, window: MonitoringWindow, now: Date) {
  const to = now.getTime();
  return {
    queries: [
      {
        refId: REF_ID,
        datasource: { uid: datasourceUid },
        expr: getLogLinesSelector(namespace),
        queryType: "range",
        maxLines: LOG_LINES_LIMIT,
        direction: "backward",
      },
    ],
    from: String(to - WINDOW_HOURS[window] * HOUR_MS),
    to: String(to),
  };
}

/** The same lines in Grafana Explore, over the same window relative to now. */
export function getLogLinesExploreUrl(grafanaUrl: string, datasourceUid: string, namespace: string, window: MonitoringWindow): string {
  const root = grafanaUrl.replace(/\/+$/, "");
  const panes = {
    a: {
      datasource: datasourceUid,
      queries: [{ refId: "A", expr: getLogLinesSelector(namespace), datasource: { type: "loki", uid: datasourceUid } }],
      range: { from: `now-${window}`, to: "now" },
    },
  };
  return `${root}/explore?schemaVersion=1&orgId=1&panes=${encodeURIComponent(JSON.stringify(panes))}`;
}

/** The level a line's labels name: its `severity_text`, else Loki's `detected_level`; null when neither is one. */
export function getLineLevel(labels: Readonly<Record<string, unknown>>): LogLineLevel | null {
  for (const key of ["severity_text", "detected_level"]) {
    const value = labels[key];
    if (typeof value !== "string") {
      continue;
    }
    if (/^(error|fatal|critical)$/i.test(value)) {
      return "error";
    }
    if (/^(warn|warning)$/i.test(value)) {
      return "warn";
    }
  }
  return null;
}

/** A message no longer than LOG_LINE_MAX_LENGTH, and whether its end was cut. */
export function cutMessage(message: string): { readonly message: string; readonly isCut: boolean } {
  const characters = Array.from(message);
  return characters.length <= LOG_LINE_MAX_LENGTH
    ? { message, isCut: false }
    : { message: `${characters.slice(0, LOG_LINE_MAX_LENGTH).join("")}…`, isCut: true };
}

/** The column of the first field named one of `names`, or null when the frame has none. */
function getColumn(frame: Frame, names: readonly string[]): readonly unknown[] | null {
  const index = frame.schema?.fields.findIndex((field) => names.includes(field.name)) ?? -1;
  return index === -1 ? null : (frame.data?.values[index] ?? null);
}

/** A time column's value as epoch milliseconds (Grafana sends times as numbers), or null. */
function toEpochMs(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.trunc(value);
  }
  return null;
}

/**
 * Every frame's lines, newest first (a later time first, then the id), at most LOG_LINES_LIMIT. Null when a frame
 * with values misses a field, or a time, message or labels value is not what it must be.
 */
export function toLogLines(frames: readonly Frame[]): LogLine[] | null {
  const lines: LogLine[] = [];
  for (const frame of frames) {
    if ((frame.data?.values.length ?? 0) === 0) {
      continue;
    }
    const labels = getColumn(frame, ["labels"]);
    const times = getColumn(frame, ["Time", "timestamp"]);
    const messages = getColumn(frame, ["Line", "body"]);
    const ids = getColumn(frame, ["id"]);
    if (labels === null || times === null || messages === null) {
      return null;
    }
    for (const [index, message] of messages.entries()) {
      const at = toEpochMs(times[index]);
      const lineLabels = labelsSchema.safeParse(labels[index]);
      if (typeof message !== "string" || at === null || !lineLabels.success) {
        return null;
      }
      const level = getLineLevel(lineLabels.data);
      if (level === null) {
        // The selector picks only these levels; a line Grafana names otherwise is not one of them.
        continue;
      }
      const id = ids?.[index];
      const service = lineLabels.data.service_name;
      lines.push({
        id: typeof id === "string" && id !== "" ? id : `${String(at)}-${String(lines.length)}`,
        at,
        level,
        service: typeof service === "string" && service !== "" ? service : null,
        ...cutMessage(message),
      });
    }
  }
  return lines.sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0)).slice(0, LOG_LINES_LIMIT);
}

export async function queryLogLines(options: {
  readonly source: GrafanaSource;
  readonly datasourceUid: string;
  readonly namespace: string;
  readonly window: MonitoringWindow;
  readonly now: Date;
}): Promise<LogLinesRead> {
  const { source, datasourceUid, namespace, window, now } = options;
  const root = source.url.replace(/\/+$/, "");
  const result = await requestJson({
    url: `${root}/api/ds/query`,
    method: "POST",
    headers: { Accept: "application/json", Authorization: `Bearer ${source.token}` },
    body: getLogLinesQueryBody(datasourceUid, namespace, window, now),
    schema: answerSchema,
    fetch: source.fetch,
  });
  if (!result.ok) {
    return { ok: false, kind: getLogsQueryFailure(result) };
  }
  const answer = result.value?.results[REF_ID];
  if (answer === undefined) {
    return { ok: false, kind: "invalid_answer" };
  }
  if (typeof answer.error === "string" && answer.error !== "") {
    return { ok: false, kind: "query_failed" };
  }
  const lines = toLogLines(answer.frames ?? []);
  return lines === null ? { ok: false, kind: "invalid_answer" } : { ok: true, lines };
}
