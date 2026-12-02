// MON-1: the window kept in the address and the shape of the route's answer.
import { describe, expect, it } from "vitest";
import { isQuietWindow, logSeriesAnswerSchema, parseMonitoringWindow } from "../../src/monitoring/log-series.ts";

describe("parseMonitoringWindow", () => {
  it("takes 24h and 7d and falls back to 24h for anything else", () => {
    expect(parseMonitoringWindow("7d")).toBe("7d");
    expect(parseMonitoringWindow("24h")).toBe("24h");
    for (const value of [undefined, null, "", "30d", ["7d"]]) {
      expect(parseMonitoringWindow(value)).toBe("24h");
    }
  });
});

describe("logSeriesAnswerSchema", () => {
  it("takes every kind of answer and rejects an unknown failure code or a negative count", () => {
    expect(logSeriesAnswerSchema.parse({ kind: "series", window: "7d", readAt: 0, points: [{ at: 0, error: 1, warn: 2 }] })).toMatchObject({ kind: "series" });
    expect(logSeriesAnswerSchema.parse({ kind: "failed", reason: "refused" })).toEqual({ kind: "failed", reason: "refused" });
    expect(logSeriesAnswerSchema.parse({ kind: "no_folder" })).toEqual({ kind: "no_folder" });
    expect(logSeriesAnswerSchema.parse({ kind: "logs_not_configured" })).toEqual({ kind: "logs_not_configured" });
    expect(logSeriesAnswerSchema.safeParse({ kind: "failed", reason: "boom" }).success).toBe(false);
    expect(logSeriesAnswerSchema.safeParse({ kind: "series", window: "24h", readAt: 0, points: [{ at: 0, error: -1, warn: 0 }] }).success).toBe(false);
  });
});

describe("isQuietWindow", () => {
  it("is true only when no hour has a record of either level", () => {
    expect(isQuietWindow([])).toBe(true);
    expect(isQuietWindow([{ at: 0, error: 0, warn: 0 }])).toBe(true);
    expect(isQuietWindow([{ at: 0, error: 0, warn: 1 }])).toBe(false);
  });
});
