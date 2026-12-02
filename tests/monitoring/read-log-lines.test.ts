// MON-2: a project's newest ERROR and WARN log lines, read with one log query through Grafana's data source query API:
// newest first, at most 50, a long message cut, the level from the line's labels, and a failure as a code only.
import { fakeFetch } from "@softure-ai/testing";
import { describe, expect, it } from "vitest";
import { LOG_LINE_MAX_LENGTH, LOG_LINES_LIMIT } from "../../src/monitoring/log-lines.ts";
import { cutMessage, getLineLevel, getLogLinesExploreUrl, getLogLinesQueryBody, getLogLinesSelector, queryLogLines, toLogLines } from "../../src/monitoring/read-log-lines.ts";
import { createLogLinesAnswer } from "../support/grafana-fixture.ts";

const GRAFANA = "https://grafana.example.test";
const SOURCE = { url: `${GRAFANA}/`, token: "grafana-secret-token" };
const QUERY_URL = `${GRAFANA}/api/ds/query`;
const NOW = new Date("2026-12-02T14:37:12Z");
const SELECTOR = '{service_namespace="alpha-alerts"} | severity_text=~"(?i)error|fatal|warn|warning"';

/** The frames of a fixture answer's one result. */
function framesOf(answer: ReturnType<typeof createLogLinesAnswer>) {
  return answer.results.lines?.frames ?? [];
}

function read(json: unknown, status = 200, window: "24h" | "7d" = "24h") {
  const grafana = fakeFetch([{ method: "POST", url: QUERY_URL, status, json }]);
  return { grafana, result: queryLogLines({ source: { ...SOURCE, fetch: grafana.fetch }, datasourceUid: "example-logs", namespace: "alpha-alerts", window, now: NOW }) };
}

describe("the log lines query", () => {
  it("selects both levels the chart counts, case-insensitively", () => {
    expect(getLogLinesSelector("alpha-alerts")).toBe(SELECTOR);
  });

  it.each([
    ["24h", 24],
    ["7d", 168],
  ] as const)("asks for the newest 50 lines of the %s window, backward, in one log query", (window, hours) => {
    expect(getLogLinesQueryBody("example-logs", "alpha-alerts", window, NOW)).toEqual({
      queries: [{ refId: "lines", datasource: { uid: "example-logs" }, expr: SELECTOR, queryType: "range", maxLines: 50, direction: "backward" }],
      from: String(NOW.getTime() - hours * 3_600_000),
      to: String(NOW.getTime()),
    });
  });

  it("links Grafana Explore on the same selector and window", () => {
    const url = new URL(getLogLinesExploreUrl(`${GRAFANA}/`, "example-logs", "alpha-alerts", "7d"));
    expect(`${url.origin}${url.pathname}`).toBe(`${GRAFANA}/explore`);
    expect(url.searchParams.get("schemaVersion")).toBe("1");
    expect(JSON.parse(url.searchParams.get("panes") ?? "null")).toEqual({
      a: {
        datasource: "example-logs",
        queries: [{ refId: "A", expr: SELECTOR, datasource: { type: "loki", uid: "example-logs" } }],
        range: { from: "now-7d", to: "now" },
      },
    });
    expect(new URL(getLogLinesExploreUrl(GRAFANA, "example-logs", "alpha-alerts", "24h")).searchParams.get("panes")).toContain('"from":"now-24h"');
  });
});

describe("the lines of an answer", () => {
  it.each([
    ["ERROR", "error"],
    ["error", "error"],
    ["FATAL", "error"],
    ["WARN", "warn"],
    ["Warning", "warn"],
  ] as const)("reads severity %s as %s", (severity, level) => {
    expect(getLineLevel({ severity_text: severity })).toBe(level);
  });

  it("falls back on Loki's detected level, and names no level for anything else", () => {
    expect(getLineLevel({ detected_level: "warn" })).toBe("warn");
    expect(getLineLevel({ severity_text: "INFO" })).toBeNull();
    expect(getLineLevel({})).toBeNull();
  });

  it("keeps a message up to the limit and cuts a longer one, marked", () => {
    const exact = "x".repeat(LOG_LINE_MAX_LENGTH);
    expect(cutMessage(exact)).toEqual({ message: exact, isCut: false });
    const cut = cutMessage(`${exact}tail`);
    expect(cut.isCut).toBe(true);
    expect(cut.message).toBe(`${exact}…`);
    expect(cutMessage("")).toEqual({ message: "", isCut: false });
  });

  it("merges every stream's lines newest first", () => {
    const answer = createLogLinesAnswer([
      [
        { at: 3_000, severity: "WARN", message: "slow answer", service: "alpha-worker", id: "c" },
        { at: 1_000, severity: "ERROR", message: "read failed\n  at step one", service: "alpha-worker", id: "a" },
      ],
      [{ at: 2_000, severity: "FATAL", message: "cannot start", id: "b" }],
    ]);
    expect(toLogLines(framesOf(answer))).toEqual([
      { id: "c", at: 3_000, level: "warn", service: "alpha-worker", message: "slow answer", isCut: false },
      { id: "b", at: 2_000, level: "error", service: null, message: "cannot start", isCut: false },
      { id: "a", at: 1_000, level: "error", service: "alpha-worker", message: "read failed\n  at step one", isCut: false },
    ]);
  });

  it("reads Grafana's data-plane log frames (timestamp and body) the same way", () => {
    const frame = {
      schema: { fields: [{ name: "labels" }, { name: "timestamp" }, { name: "body" }, { name: "id" }] },
      data: { values: [[{ severity_text: "ERROR", service_name: "alpha-app" }], [5_000], ["boom"], ["z"]] },
    };
    expect(toLogLines([frame])).toEqual([{ id: "z", at: 5_000, level: "error", service: "alpha-app", message: "boom", isCut: false }]);
  });

  it("keeps at most 50 lines, the newest", () => {
    const lines = Array.from({ length: 60 }, (_, index) => ({ at: index, severity: "ERROR", message: `line ${String(index)}` }));
    const read = toLogLines(framesOf(createLogLinesAnswer([lines]))) ?? [];
    expect(read).toHaveLength(LOG_LINES_LIMIT);
    expect(read[0]?.message).toBe("line 59");
    expect(read.at(-1)?.message).toBe("line 10");
  });

  it("skips a line whose labels name another level", () => {
    const answer = createLogLinesAnswer([[{ at: 1, severity: "INFO", message: "fine" }, { at: 2, severity: "WARN", message: "odd" }]]);
    expect(toLogLines(framesOf(answer))?.map((line) => line.message)).toEqual(["odd"]);
  });

  it("reads a frame without values as no lines, and a frame that misses a field or a value as no answer", () => {
    expect(toLogLines([{ schema: { fields: [] } }])).toEqual([]);
    expect(toLogLines([{ schema: { fields: [{ name: "Time" }, { name: "Line" }] }, data: { values: [[1], ["x"]] } }])).toBeNull();
    expect(toLogLines([{ schema: { fields: [{ name: "labels" }, { name: "Time" }, { name: "Line" }] }, data: { values: [[{}], ["noon"], ["x"]] } }])).toBeNull();
    expect(toLogLines([{ schema: { fields: [{ name: "labels" }, { name: "Time" }, { name: "Line" }] }, data: { values: [["labels"], [1], ["x"]] } }])).toBeNull();
    expect(toLogLines([{ schema: { fields: [{ name: "labels" }, { name: "Time" }, { name: "Line" }] }, data: { values: [[{}], [1], [42]] } }])).toBeNull();
  });
});

describe("queryLogLines", () => {
  it("reads the lines with the token, in one request", async () => {
    const { grafana, result } = read(createLogLinesAnswer([[{ at: 9_000, severity: "ERROR", message: "read failed", service: "alpha-app", id: "q" }]]));
    await expect(result).resolves.toEqual({ ok: true, lines: [{ id: "q", at: 9_000, level: "error", service: "alpha-app", message: "read failed", isCut: false }] });
    expect(grafana.calls).toHaveLength(1);
    expect(grafana.calls[0]?.headers.authorization).toBe("Bearer grafana-secret-token");
    expect(JSON.parse(grafana.calls[0]?.body ?? "{}")).toEqual(getLogLinesQueryBody("example-logs", "alpha-alerts", "24h", NOW));
  });

  it("reads no lines when no frame matched", async () => {
    await expect(read(createLogLinesAnswer([]), 200, "7d").result).resolves.toEqual({ ok: true, lines: [] });
  });

  it.each([
    ["refused (401)", 401, { message: "Unauthorized" }, "refused"],
    ["refused (403)", 403, { message: "Forbidden" }, "refused"],
    ["unavailable (503)", 503, {}, "unavailable"],
    ["a rejected query (400)", 400, { results: { lines: { error: "parse error" } } }, "query_failed"],
    ["an unknown data source (404)", 404, { message: "Data source not found" }, "query_failed"],
    ["an error in the result", 200, { results: { lines: { error: "parse error" } } }, "query_failed"],
    ["no result", 200, { results: {} }, "invalid_answer"],
    ["a line that is not text", 200, { results: { lines: { frames: [{ schema: { fields: [{ name: "labels" }, { name: "Time" }, { name: "Line" }] }, data: { values: [[{}], [1], [7]] } }] } } }, "invalid_answer"],
    ["something else", 200, { message: "hello" }, "invalid_answer"],
  ] as const)("fails with a code when Grafana answers %s", async (_case, status, json, kind) => {
    await expect(read(json, status).result).resolves.toEqual({ ok: false, kind });
  });

  it("fails as unavailable when Grafana cannot be reached, naming neither the URL nor the token", async () => {
    const answer = await queryLogLines({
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
