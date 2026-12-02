// Counts a project's ERROR and FATAL log records over the last 24 hours with one instant query through Grafana's
// data source query API, with the service account token the health read uses. Failures carry a code only: never the
// URL, the token or the answer (NFR-6).
import { requestJson } from "@softure-ai/core";
import { z } from "zod";
import type { GrafanaSource } from "../observability/grafana-rules.ts";
import { LOG_ERRORS_WINDOW_HOURS } from "./log-errors.ts";

const frameSchema = z.looseObject({
  data: z.looseObject({ values: z.array(z.array(z.unknown())) }).optional(),
});

const answerSchema = z.looseObject({
  results: z.record(z.string(), z.looseObject({ error: z.string().optional(), frames: z.array(frameSchema).optional() })),
});

const REF_ID = "A";
const RANGE = { from: `now-${LOG_ERRORS_WINDOW_HOURS}h`, to: "now" } as const;

export type LogErrorsQueryFailure = "refused" | "unavailable" | "query_failed" | "invalid_answer";

export type LogErrorsQueryRead = { readonly ok: true; readonly count: number } | { readonly ok: false; readonly kind: LogErrorsQueryFailure };

/** The project's ERROR and FATAL records, as the projects' own error rules select them. */
export function getErrorRecordsSelector(namespace: string): string {
  return `{service_namespace=${JSON.stringify(namespace)}} | severity_text=~"(?i)error|fatal"`;
}

/** The instant query that counts those records over the window, every stream summed into one series. */
export function getLogErrorsExpression(namespace: string): string {
  return `sum(count_over_time(${getErrorRecordsSelector(namespace)} [${LOG_ERRORS_WINDOW_HOURS}h]))`;
}

/** The body of `POST /api/ds/query` that counts a project's error records. */
export function getLogErrorsQueryBody(datasourceUid: string, namespace: string) {
  return {
    queries: [{ refId: REF_ID, datasource: { uid: datasourceUid }, expr: getLogErrorsExpression(namespace), queryType: "instant", instant: true }],
    ...RANGE,
  };
}

/** The error records in Grafana Explore over the same window. */
export function getExploreUrl(grafanaUrl: string, datasourceUid: string, namespace: string): string {
  const root = grafanaUrl.replace(/\/+$/, "");
  const panes = {
    a: {
      datasource: datasourceUid,
      queries: [{ refId: REF_ID, expr: getErrorRecordsSelector(namespace), datasource: { type: "loki", uid: datasourceUid } }],
      range: RANGE,
    },
  };
  return `${root}/explore?schemaVersion=1&orgId=1&panes=${encodeURIComponent(JSON.stringify(panes))}`;
}

/** The sum of every frame's value column (the last one; the first is the time). No frame or no value is 0. */
function sumFrames(frames: readonly z.infer<typeof frameSchema>[]): number | null {
  let count = 0;
  for (const frame of frames) {
    const values = frame.data?.values.at(-1) ?? [];
    for (const value of values) {
      if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
        return null;
      }
      count += value;
    }
  }
  return Math.round(count);
}

/** What a failed `/api/ds/query` call means, as a code only (NFR-6); shared by every logs query. */
export function getLogsQueryFailure(failure: { readonly error: string; readonly status: number | null }): LogErrorsQueryFailure {
  if (failure.error === "core.http_refused") {
    return "refused";
  }
  if (failure.error === "core.http_unexpected_answer") {
    // A 4xx is Grafana rejecting the query (an unknown data source, a bad expression); a 2xx failed the schema.
    const isRejected = failure.status !== null && failure.status >= 400 && failure.status < 500;
    return isRejected ? "query_failed" : "invalid_answer";
  }
  return failure.error === "core.http_conflict" ? "query_failed" : "unavailable";
}

export async function queryLogErrors(source: GrafanaSource, datasourceUid: string, namespace: string): Promise<LogErrorsQueryRead> {
  const root = source.url.replace(/\/+$/, "");
  const result = await requestJson({
    url: `${root}/api/ds/query`,
    method: "POST",
    headers: { Accept: "application/json", Authorization: `Bearer ${source.token}` },
    body: getLogErrorsQueryBody(datasourceUid, namespace),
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
  if (answer.error !== undefined && answer.error !== "") {
    return { ok: false, kind: "query_failed" };
  }
  const count = sumFrames(answer.frames ?? []);
  return count === null ? { ok: false, kind: "invalid_answer" } : { ok: true, count };
}
