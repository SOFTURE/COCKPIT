// MON-3: the alerts route passes the shared checks without the logs data source (a session first, a watched project,
// Grafana, the folder of the last health read), then answers the folder's rules with its alert list, or a code only.
// The token never leaves the server.
import { fakeFetch } from "@softure-ai/testing";
import { describe, expect, it, vi } from "vitest";
import type { HealthView } from "../../src/adapters/observability/health-view.ts";
import { alertStatesAnswerSchema } from "../../src/monitoring/alert-states.ts";
import { answerAlertStates } from "../../src/monitoring/alert-states-route.ts";
import type { MonitoringAccessInput } from "../../src/monitoring/monitoring-route.ts";
import { createRuleHistoryAnswer, createRuleStatesAnswer } from "../support/grafana-fixture.ts";

const GRAFANA = "https://grafana.example.test";
const NOW = new Date("2026-12-02T14:37:12Z");
const ALERTS_URL = `${GRAFANA}/alerting/list?search=namespace%3Aalpha`;
const ORIGIN = { source: { kind: "name" as const }, folderTitle: "alpha alerts", folderUid: "alpha-alerts", alertsUrl: ALERTS_URL };
const HEALTHY: HealthView = { kind: "healthy", rules: 1, origin: ORIGIN };
const RULES = createRuleStatesAnswer([
  { uid: "alpha-silent", title: "Alpha app silent", state: "firing", folderUid: "alpha-alerts", instances: [{ state: "Alerting", activeAt: "2026-12-02T14:30:00Z" }] },
]);

function input(overrides: Partial<MonitoringAccessInput> = {}, json: unknown = RULES) {
  const grafana = fakeFetch([
    { method: "GET", url: `${GRAFANA}/api/prometheus/grafana/api/v1/rules?folder_uid=alpha-alerts`, json },
    { method: "GET", url: /\/api\/v1\/rules\/history\?/, json: createRuleHistoryAnswer("alpha-silent", [{ at: Date.parse("2026-12-02T14:30:00Z"), previous: "Pending", current: "Alerting" }]) },
  ]);
  const loaders = { isSignedIn: vi.fn(() => Promise.resolve(true)), findProjectKey: vi.fn(() => Promise.resolve<string | null>("example-org/alpha-app")), loadHealth: vi.fn(() => Promise.resolve(HEALTHY)) };
  return { grafana, loaders, input: { ...loaders, grafana: { url: GRAFANA, token: "grafana-secret-token", fetch: grafana.fetch }, now: NOW, ...overrides } };
}

describe("answerAlertStates", () => {
  it("refuses without a session before it reads the project, its health or Grafana", async () => {
    const { grafana, loaders, input: request } = input({ isSignedIn: () => Promise.resolve(false) });
    await expect(answerAlertStates(request)).resolves.toEqual({ status: 401, body: { error: "auth.unauthorized" } });
    expect(loaders.findProjectKey).not.toHaveBeenCalled();
    expect(loaders.loadHealth).not.toHaveBeenCalled();
    expect(grafana.calls).toEqual([]);
  });

  it("answers 404 for a project that is not watched, and while Grafana is not configured", async () => {
    const unwatched = input({ findProjectKey: () => Promise.resolve(null) });
    await expect(answerAlertStates(unwatched.input)).resolves.toEqual({ status: 404, body: { error: "monitoring.not_found" } });
    expect(unwatched.grafana.calls).toEqual([]);
    await expect(answerAlertStates(input({ grafana: null }).input)).resolves.toEqual({ status: 404, body: { error: "monitoring.not_found" } });
  });

  it.each<[string, HealthView]>([
    ["no health read", { kind: "none" }],
    ["an unknown health", { kind: "unknown", reason: "backend_refused" }],
    ["a read before GH-4 (no folder uid)", { kind: "healthy", rules: 1, origin: { ...ORIGIN, folderUid: undefined } }],
  ])("says there is no folder after %s, never asking Grafana", async (_case, health) => {
    const folderless = input({ loadHealth: () => Promise.resolve(health) });
    await expect(answerAlertStates(folderless.input)).resolves.toEqual({ status: 200, body: { kind: "no_folder" } });
    expect(folderless.grafana.calls).toEqual([]);
  });

  it("answers the rules and the folder's alert list in the shape the browser parses, without the token, with no logs data source", async () => {
    const { input: request } = input();
    const result = await answerAlertStates(request);
    expect(result.status).toBe(200);
    const body = alertStatesAnswerSchema.parse(JSON.parse(JSON.stringify(result.body)));
    expect(body).toEqual({
      kind: "rules",
      readAt: NOW.getTime(),
      alertsUrl: ALERTS_URL,
      rules: [
        {
          id: "alpha-silent",
          title: "Alpha app silent",
          state: "firing",
          since: Date.parse("2026-12-02T14:30:00Z"),
          history: [{ at: Date.parse("2026-12-02T14:30:00Z"), from: "pending", to: "firing" }],
        },
      ],
    });
    expect(JSON.stringify(result)).not.toContain("secret");
  });

  it("answers a failure as a code only", async () => {
    const result = await answerAlertStates(input({}, { message: "hello" }).input);
    expect(result).toEqual({ status: 200, body: { kind: "failed", reason: "invalid_answer" } });
    expect(JSON.stringify(result)).not.toMatch(/grafana|secret|hello/);
  });
});
