// MON-1: the series route answers a signed-in user only (401 before anything is read), a watched project only, while
// Grafana is configured; then the hourly counts of the folder the last health read resolved, or why there are none.
import { fakeFetch } from "@softure-ai/testing";
import { describe, expect, it, vi } from "vitest";
import type { HealthView } from "../../src/adapters/observability/health-view.ts";
import { logSeriesAnswerSchema } from "../../src/monitoring/log-series.ts";
import { answerLogSeries, getLogsNamespace, type LogSeriesRouteInput } from "../../src/monitoring/log-series-route.ts";
import { createLogSeriesAnswer } from "../support/grafana-fixture.ts";

const GRAFANA = "https://grafana.example.test";
const NOW = new Date("2026-12-02T14:37:12Z");
const END = Date.parse("2026-12-02T14:00:00Z");
const ORIGIN = { source: { kind: "name" as const }, folderTitle: "alpha alerts", folderUid: "alpha-alerts", alertsUrl: `${GRAFANA}/alerting/list` };
const HEALTHY: HealthView = { kind: "healthy", rules: 1, origin: ORIGIN };

function input(overrides: Partial<LogSeriesRouteInput> = {}, json: unknown = createLogSeriesAnswer({ error: [[END, 4]], warn: [] })) {
  const grafana = fakeFetch([{ method: "POST", url: `${GRAFANA}/api/ds/query`, json }]);
  const loaders = { isSignedIn: vi.fn(() => Promise.resolve(true)), findProjectKey: vi.fn(() => Promise.resolve<string | null>("example-org/alpha-app")), loadHealth: vi.fn(() => Promise.resolve(HEALTHY)) };
  return {
    grafana,
    loaders,
    input: {
      ...loaders,
      grafana: { url: GRAFANA, token: "grafana-secret-token", fetch: grafana.fetch },
      datasourceUid: "example-logs",
      window: "24h" as const,
      now: NOW,
      ...overrides,
    },
  };
}

describe("answerLogSeries", () => {
  it("refuses without a session before it reads the project, its health or Grafana", async () => {
    const { grafana, loaders, input: request } = input({ isSignedIn: () => Promise.resolve(false) });
    await expect(answerLogSeries(request)).resolves.toEqual({ status: 401, body: { error: "auth.unauthorized" } });
    expect(loaders.findProjectKey).not.toHaveBeenCalled();
    expect(loaders.loadHealth).not.toHaveBeenCalled();
    expect(grafana.calls).toEqual([]);
  });

  it("answers 404 for a project that is not watched, and while Grafana is not configured", async () => {
    const unwatched = input({ findProjectKey: () => Promise.resolve(null) });
    await expect(answerLogSeries(unwatched.input)).resolves.toEqual({ status: 404, body: { error: "monitoring.not_found" } });
    expect(unwatched.grafana.calls).toEqual([]);
    await expect(answerLogSeries(input({ grafana: null }).input)).resolves.toMatchObject({ status: 404 });
  });

  it("says the logs are not configured without the data source uid", async () => {
    const { grafana, input: request } = input({ datasourceUid: null });
    await expect(answerLogSeries(request)).resolves.toEqual({ status: 200, body: { kind: "logs_not_configured" } });
    expect(grafana.calls).toEqual([]);
  });

  it.each([
    ["no health read", { kind: "none" }],
    ["an unknown health read", { kind: "unknown", reason: "backend_refused" }],
    ["a health read without its origin", { kind: "healthy", rules: 1 }],
  ] as const)("answers no folder for %s, without asking Grafana", async (_case, health) => {
    const { grafana, input: request } = input({ loadHealth: () => Promise.resolve<HealthView>(health) });
    await expect(answerLogSeries(request)).resolves.toEqual({ status: 200, body: { kind: "no_folder" } });
    expect(grafana.calls).toEqual([]);
  });

  it("answers the hourly points of the folder the health read resolved, in the shape the browser parses", async () => {
    const { grafana, input: request } = input({ loadHealth: () => Promise.resolve<HealthView>({ kind: "unhealthy", firing: ["Alpha app silent"], origin: ORIGIN }) });
    const result = await answerLogSeries(request);
    expect(result.status).toBe(200);
    const body = logSeriesAnswerSchema.parse(JSON.parse(JSON.stringify(result.body)));
    expect(body).toMatchObject({ kind: "series", window: "24h", readAt: NOW.getTime() });
    expect(body.kind === "series" ? body.points.at(-1) : null).toEqual({ at: END, error: 4, warn: 0 });
    expect(JSON.stringify(grafana.calls[0]?.json)).toContain('service_namespace=\\"alpha-alerts\\"');
  });

  it("answers a failure as a code only", async () => {
    const { input: request } = input({}, { message: "hello" });
    const result = await answerLogSeries(request);
    expect(result).toEqual({ status: 200, body: { kind: "failed", reason: "invalid_answer" } });
    expect(JSON.stringify(result)).not.toMatch(/grafana|secret|hello/);
  });
});

describe("getLogsNamespace", () => {
  it("is the folder uid of a healthy or unhealthy read, else null", () => {
    expect(getLogsNamespace(HEALTHY)).toBe("alpha-alerts");
    expect(getLogsNamespace({ kind: "none" })).toBeNull();
  });
});
