// MON-1: a project's ERROR and WARN log records per hour, read with one range query (two refIds) through Grafana's data
// source query API; hours Grafana leaves out count 0, and a failure is a code only.
import { fakeFetch } from "@softure-ai/testing";
import { describe, expect, it } from "vitest";
import { getLogSeriesQueryBody, getWarnRecordsSelector, getWindowEnd, HOUR_MS, queryLogSeries, toHourlyPoints } from "../../src/monitoring/read-log-series.ts";
import { createLogSeriesAnswer } from "../support/grafana-fixture.ts";

const GRAFANA = "https://grafana.example.test";
const SOURCE = { url: `${GRAFANA}/`, token: "grafana-secret-token" };
const QUERY_URL = `${GRAFANA}/api/ds/query`;
const NOW = new Date("2026-12-02T14:37:12Z");
const END = Date.parse("2026-12-02T14:00:00Z");
const ERROR_EXPR = 'sum(count_over_time({service_namespace="alpha-alerts"} | severity_text=~"(?i)error|fatal" [1h]))';
const WARN_EXPR = 'sum(count_over_time({service_namespace="alpha-alerts"} | severity_text=~"(?i)warn|warning" [1h]))';

function read(json: unknown, status = 200, window: "24h" | "7d" = "24h") {
  const grafana = fakeFetch([{ method: "POST", url: QUERY_URL, status, json }]);
  return { grafana, result: queryLogSeries({ source: { ...SOURCE, fetch: grafana.fetch }, datasourceUid: "example-logs", namespace: "alpha-alerts", window, now: NOW }) };
}

describe("the hourly log series query", () => {
  it("ends on the last full hour", () => {
    expect(getWindowEnd(NOW)).toBe(END);
    expect(getWindowEnd(new Date(END))).toBe(END);
  });

  it("selects WARN and WARNING records case-insensitively", () => {
    expect(getWarnRecordsSelector("alpha-alerts")).toBe('{service_namespace="alpha-alerts"} | severity_text=~"(?i)warn|warning"');
  });

  it("asks for 24 hourly points of both levels in one request", () => {
    const query = (refId: string, expr: string) => ({
      refId,
      datasource: { uid: "example-logs" },
      expr,
      queryType: "range",
      step: "1h",
      intervalMs: HOUR_MS,
      maxDataPoints: 24,
    });
    expect(getLogSeriesQueryBody("example-logs", "alpha-alerts", "24h", NOW)).toEqual({
      queries: [query("error", ERROR_EXPR), query("warn", WARN_EXPR)],
      from: String(END - 23 * HOUR_MS),
      to: String(END),
    });
  });

  it("asks for 168 hourly points over 7 days", () => {
    const body = getLogSeriesQueryBody("example-logs", "alpha-alerts", "7d", NOW);
    expect(body.from).toBe(String(END - 167 * HOUR_MS));
    expect(body.to).toBe(String(END));
    expect(body.queries.map((query) => query.maxDataPoints)).toEqual([168, 168]);
  });
});

describe("toHourlyPoints", () => {
  it("fills the hours Grafana left out with 0, oldest first, ending at the window's end", () => {
    const points = toHourlyPoints({ error: new Map([[END - HOUR_MS, 2]]), warn: new Map([[END, 5]]) }, END, 3);
    expect(points).toEqual([
      { at: END - 2 * HOUR_MS, error: 0, warn: 0 },
      { at: END - HOUR_MS, error: 2, warn: 0 },
      { at: END, error: 0, warn: 5 },
    ]);
  });
});

describe("queryLogSeries", () => {
  it("reads both levels with the token and buckets them per hour", async () => {
    const { grafana, result } = read(createLogSeriesAnswer({ error: [[END - HOUR_MS, 3], [END, 1]], warn: [[END - 5 * HOUR_MS, 7]] }));
    const answer = await result;
    expect(answer.ok).toBe(true);
    if (!answer.ok) {
      return;
    }
    expect(answer.points).toHaveLength(24);
    expect(answer.points.at(-1)).toEqual({ at: END, error: 1, warn: 0 });
    expect(answer.points.at(-2)).toEqual({ at: END - HOUR_MS, error: 3, warn: 0 });
    expect(answer.points.at(-6)).toEqual({ at: END - 5 * HOUR_MS, error: 0, warn: 7 });
    expect(answer.points.reduce((sum, point) => sum + point.error + point.warn, 0)).toBe(11);
    expect(grafana.calls).toHaveLength(1);
    expect(grafana.calls[0]?.headers.authorization).toBe("Bearer grafana-secret-token");
    expect(grafana.calls[0]?.json).toEqual(getLogSeriesQueryBody("example-logs", "alpha-alerts", "24h", NOW));
  });

  it("reads 168 points over 7 days, all 0 without a frame", async () => {
    const answer = await read(createLogSeriesAnswer({ error: [], warn: [] }), 200, "7d").result;
    expect(answer).toEqual({ ok: true, points: Array.from({ length: 168 }, (_, index) => ({ at: END - (167 - index) * HOUR_MS, error: 0, warn: 0 })) });
  });

  it.each([
    ["refused (401)", 401, { message: "Unauthorized" }, "refused"],
    ["refused (403)", 403, { message: "Forbidden" }, "refused"],
    ["unavailable (503)", 503, {}, "unavailable"],
    ["a rejected query (400)", 400, { results: { error: { error: "parse error" } } }, "query_failed"],
    ["an unknown data source (404)", 404, { message: "Data source not found" }, "query_failed"],
    ["an error in one result", 200, { results: { error: { frames: [] }, warn: { error: "parse error" } } }, "query_failed"],
    ["no result for a level", 200, { results: { error: { frames: [] } } }, "invalid_answer"],
    ["a count that is not a number", 200, { results: { error: { frames: [{ data: { values: [[END], ["many"]] } }] }, warn: { frames: [] } } }, "invalid_answer"],
    ["a time that is not a number", 200, { results: { error: { frames: [{ data: { values: [["noon"], [1]] } }] }, warn: { frames: [] } } }, "invalid_answer"],
    ["something else", 200, { message: "hello" }, "invalid_answer"],
  ] as const)("fails with a code when Grafana answers %s", async (_case, status, json, kind) => {
    await expect(read(json, status).result).resolves.toEqual({ ok: false, kind });
  });

  it("fails as unavailable when Grafana cannot be reached, naming neither the URL nor the token", async () => {
    const answer = await queryLogSeries({
      source: { ...SOURCE, fetch: () => Promise.reject(new TypeError("fetch failed")) },
      datasourceUid: "example-logs",
      namespace: "alpha-alerts",
      window: "24h",
      now: NOW,
    });
    expect(answer).toEqual({ ok: false, kind: "unavailable" });
    expect(JSON.stringify(answer)).not.toMatch(/grafana|secret/);
  });
});
