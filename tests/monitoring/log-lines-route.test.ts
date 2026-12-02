// MON-2: the lines route passes the same checks as the chart's (a session first, a watched project, Grafana and its
// logs data source, the folder of the last health read), then answers the newest lines with their Explore link, or a
// code only. The token never leaves the server.
import { fakeFetch } from "@softure-ai/testing";
import { describe, expect, it, vi } from "vitest";
import type { HealthView } from "../../src/adapters/observability/health-view.ts";
import { logLinesAnswerSchema } from "../../src/monitoring/log-lines.ts";
import { answerLogLines } from "../../src/monitoring/log-lines-route.ts";
import type { MonitoringRouteInput } from "../../src/monitoring/monitoring-route.ts";
import { getLogLinesExploreUrl } from "../../src/monitoring/read-log-lines.ts";
import { createLogLinesAnswer } from "../support/grafana-fixture.ts";

const GRAFANA = "https://grafana.example.test";
const NOW = new Date("2026-12-02T14:37:12Z");
const ORIGIN = { source: { kind: "name" as const }, folderTitle: "alpha alerts", folderUid: "alpha-alerts", alertsUrl: `${GRAFANA}/alerting/list` };
const HEALTHY: HealthView = { kind: "healthy", rules: 1, origin: ORIGIN };
const LINES = createLogLinesAnswer([[{ at: NOW.getTime() - 60_000, severity: "ERROR", message: "read failed", service: "alpha-worker", id: "one" }]]);

function input(overrides: Partial<MonitoringRouteInput> = {}, json: unknown = LINES) {
  const grafana = fakeFetch([{ method: "POST", url: `${GRAFANA}/api/ds/query`, json }]);
  const loaders = { isSignedIn: vi.fn(() => Promise.resolve(true)), findProjectKey: vi.fn(() => Promise.resolve<string | null>("example-org/alpha-app")), loadHealth: vi.fn(() => Promise.resolve(HEALTHY)) };
  return {
    grafana,
    loaders,
    input: { ...loaders, grafana: { url: GRAFANA, token: "grafana-secret-token", fetch: grafana.fetch }, datasourceUid: "example-logs", window: "7d" as const, now: NOW, ...overrides },
  };
}

describe("answerLogLines", () => {
  it("refuses without a session before it reads the project, its health or Grafana", async () => {
    const { grafana, loaders, input: request } = input({ isSignedIn: () => Promise.resolve(false) });
    await expect(answerLogLines(request)).resolves.toEqual({ status: 401, body: { error: "auth.unauthorized" } });
    expect(loaders.findProjectKey).not.toHaveBeenCalled();
    expect(loaders.loadHealth).not.toHaveBeenCalled();
    expect(grafana.calls).toEqual([]);
  });

  it("answers 404 for a project that is not watched, and while Grafana is not configured", async () => {
    const unwatched = input({ findProjectKey: () => Promise.resolve(null) });
    await expect(answerLogLines(unwatched.input)).resolves.toEqual({ status: 404, body: { error: "monitoring.not_found" } });
    expect(unwatched.grafana.calls).toEqual([]);
    await expect(answerLogLines(input({ grafana: null }).input)).resolves.toEqual({ status: 404, body: { error: "monitoring.not_found" } });
  });

  it("says the logs are not configured without the data source uid, and no folder without one, never asking Grafana", async () => {
    const unconfigured = input({ datasourceUid: null });
    await expect(answerLogLines(unconfigured.input)).resolves.toEqual({ status: 200, body: { kind: "logs_not_configured" } });
    const folderless = input({ loadHealth: () => Promise.resolve<HealthView>({ kind: "none" }) });
    await expect(answerLogLines(folderless.input)).resolves.toEqual({ status: 200, body: { kind: "no_folder" } });
    expect([...unconfigured.grafana.calls, ...folderless.grafana.calls]).toEqual([]);
  });

  it("answers the window's lines and their Explore link, in the shape the browser parses, without the token", async () => {
    const { grafana, input: request } = input();
    const result = await answerLogLines(request);
    expect(result.status).toBe(200);
    const body = logLinesAnswerSchema.parse(JSON.parse(JSON.stringify(result.body)));
    expect(body).toEqual({
      kind: "lines",
      window: "7d",
      readAt: NOW.getTime(),
      exploreUrl: getLogLinesExploreUrl(GRAFANA, "example-logs", "alpha-alerts", "7d"),
      lines: [{ id: "one", at: NOW.getTime() - 60_000, level: "error", service: "alpha-worker", message: "read failed", isCut: false }],
    });
    expect(JSON.stringify(grafana.calls[0]?.json)).toContain('service_namespace=\\"alpha-alerts\\"');
    expect(JSON.stringify(result)).not.toContain("secret");
  });

  it("answers a failure as a code only", async () => {
    const result = await answerLogLines(input({}, { message: "hello" }).input);
    expect(result).toEqual({ status: 200, body: { kind: "failed", reason: "invalid_answer" } });
    expect(JSON.stringify(result)).not.toMatch(/grafana|secret|hello/);
  });
});
