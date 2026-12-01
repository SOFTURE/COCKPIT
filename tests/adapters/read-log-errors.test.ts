// GH-4: a project's ERROR and FATAL log records of the last 24 hours, counted with one instant query through Grafana's
// data source query API, only for a project whose health read resolved its Grafana folder in the same scan.
import { fakeFetch, type FakeFetchRoute } from "@softure-ai/testing";
import { describe, expect, it } from "vitest";
import { createForgeClient } from "../../src/forge/client.ts";
import { createGrafanaAdapters, getLogsDatasourceUid } from "../../src/adapters/log-errors/logs-adapter.ts";
import { getExploreUrl, getLogErrorsQueryBody } from "../../src/adapters/log-errors/read-log-errors.ts";
import { TEST_FORGE_API, type ScanAnswer } from "../support/fake-forge-routes.ts";
import { createLogCountAnswer, createRulesFile, createRuleStatesAnswer } from "../support/grafana-fixture.ts";

const GRAFANA = "https://grafana.example.test";
const ENV = { GRAFANA_URL: GRAFANA, GRAFANA_TOKEN: "grafana-secret-token", GRAFANA_LOGS_DATASOURCE_UID: "example-logs" };
const PROJECT = { owner: "example-org", name: "alpha-app", branch: "main" };
const fileUrl = (path: string) => `${TEST_FORGE_API}/repos/example-org/alpha-app/contents/${path}?ref=main`;
const QUERY_URL = `${GRAFANA}/api/ds/query`;
const STATES_URL = `${GRAFANA}/api/prometheus/grafana/api/v1/rules?folder_uid=alpha-alerts`;
const NOT_FOUND: ScanAnswer = { status: 404, json: { message: "Not Found" } };
const RULES = createRulesFile("alpha-alerts", [{ uid: "alpha-silent", title: "Alpha app silent" }]);
const EXPLORE_URL = getExploreUrl(GRAFANA, "example-logs", "alpha-alerts");

const withRulesFile: FakeFetchRoute[] = [{ method: "GET", url: fileUrl("ops/grafana/rules.json"), json: RULES }];
const healthyFolder: FakeFetchRoute = {
  method: "GET",
  url: STATES_URL,
  json: createRuleStatesAnswer([{ uid: "alpha-silent", title: "Alpha app silent", state: "inactive", folderUid: "alpha-alerts" }]),
};

function scanWith(routes: { forge: FakeFetchRoute[]; grafana: FakeFetchRoute[] }, env: Record<string, string | undefined> = ENV) {
  const forge = fakeFetch(routes.forge);
  const grafana = fakeFetch(routes.grafana);
  const adapters = createGrafanaAdapters(env, grafana.fetch);
  const client = createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch });
  const scan = async () => {
    const reads: Record<string, unknown> = {};
    for (const adapter of adapters) {
      reads[adapter.id] = await adapter.read({ client, project: PROJECT });
    }
    return reads;
  };
  return { adapters, grafana, scan };
}

const countAnswer = (answer: ScanAnswer): FakeFetchRoute[] => [healthyFolder, { method: "POST", url: QUERY_URL, ...answer }];

describe("the log errors query", () => {
  it("sends the data source, the expression and the 24-hour range exactly", () => {
    expect(getLogErrorsQueryBody("example-logs", "alpha-alerts")).toEqual({
      queries: [
        {
          refId: "A",
          datasource: { uid: "example-logs" },
          expr: 'sum(count_over_time({service_namespace="alpha-alerts"} | severity_text=~"(?i)error|fatal" [24h]))',
          queryType: "instant",
          instant: true,
        },
      ],
      from: "now-24h",
      to: "now",
    });
  });

  it("links the records themselves in Grafana Explore over the same range", () => {
    const url = new URL(EXPLORE_URL);
    expect(`${url.origin}${url.pathname}`).toBe(`${GRAFANA}/explore`);
    expect(url.searchParams.get("schemaVersion")).toBe("1");
    expect(JSON.parse(url.searchParams.get("panes") ?? "")).toEqual({
      a: {
        datasource: "example-logs",
        queries: [{ refId: "A", expr: '{service_namespace="alpha-alerts"} | severity_text=~"(?i)error|fatal"', datasource: { type: "loki", uid: "example-logs" } }],
        range: { from: "now-24h", to: "now" },
      },
    });
  });

  it("reads the data source uid only when it is set", () => {
    expect(getLogsDatasourceUid({ GRAFANA_LOGS_DATASOURCE_UID: " example-logs " })).toBe("example-logs");
    expect(getLogsDatasourceUid({ GRAFANA_LOGS_DATASOURCE_UID: "" })).toBeNull();
    expect(getLogsDatasourceUid({})).toBeNull();
  });
});

describe("the logs adapter", () => {
  it("runs after the health adapter it takes the folder from", () => {
    expect(createGrafanaAdapters(ENV).map((adapter) => adapter.id)).toEqual(["observability", "logs"]);
  });

  it("counts the records of the folder the health read resolved, with the token and the link", async () => {
    const { grafana, scan } = scanWith({ forge: withRulesFile, grafana: countAnswer({ json: createLogCountAnswer(12) }) });
    await expect(scan()).resolves.toMatchObject({ logs: { status: "value", value: { count: 12, windowHours: 24, exploreUrl: EXPLORE_URL } } });
    const query = grafana.calls.find((call) => call.url === QUERY_URL);
    expect(query?.headers.authorization).toBe("Bearer grafana-secret-token");
    expect(query?.json).toEqual(getLogErrorsQueryBody("example-logs", "alpha-alerts"));
  });

  it.each([
    ["zero", createLogCountAnswer(0)],
    ["no series", createLogCountAnswer(null)],
    ["an empty frame", { results: { A: { frames: [{ data: { values: [[], []] } }] } } }],
  ])("reads %s as 0", async (_case, json) => {
    const { scan } = scanWith({ forge: withRulesFile, grafana: countAnswer({ json }) });
    await expect(scan()).resolves.toMatchObject({ logs: { status: "value", value: { count: 0 } } });
  });

  it.each([
    ["refused (401)", { status: 401, json: { message: "Unauthorized" } }, "logs_refused"],
    ["refused (403)", { status: 403, json: { message: "Forbidden" } }, "logs_refused"],
    ["unavailable (503)", { status: 503, json: {} }, "logs_unavailable"],
    ["a rejected query (400)", { status: 400, json: { results: { A: { error: "parse error" } } } }, "logs_query_failed"],
    ["an unknown data source (404)", { status: 404, json: { message: "Data source not found" } }, "logs_query_failed"],
    ["an error in the result", { json: { results: { A: { status: 400, error: "parse error" } } } }, "logs_query_failed"],
    ["no result for the query", { json: { results: {} } }, "logs_invalid_answer"],
    ["a value that is not a count", { json: { results: { A: { frames: [{ data: { values: [[1], ["many"]] } }] } } } }, "logs_invalid_answer"],
    ["something else", { json: { message: "hello" } }, "logs_invalid_answer"],
  ] as const)("shows unknown when the backend answers %s", async (_case, answer, reason) => {
    const { scan } = scanWith({ forge: withRulesFile, grafana: countAnswer(answer) });
    await expect(scan()).resolves.toMatchObject({ observability: { status: "value" }, logs: { status: "unknown", reason } });
  });

  it("reads nothing while the data source uid is unset", async () => {
    const { grafana, scan } = scanWith({ forge: withRulesFile, grafana: [healthyFolder] }, { ...ENV, GRAFANA_LOGS_DATASOURCE_UID: undefined });
    await expect(scan()).resolves.toMatchObject({ observability: { status: "value" }, logs: { status: "absent" } });
    expect(grafana.calls.map((call) => call.url)).toEqual([STATES_URL]);
  });

  it("reads nothing without a Grafana, even with the data source uid set", async () => {
    const { grafana, scan } = scanWith({ forge: [], grafana: [] }, { GRAFANA_LOGS_DATASOURCE_UID: "example-logs" });
    await expect(scan()).resolves.toEqual({ observability: { status: "absent" }, logs: { status: "absent" } });
    expect(grafana.calls).toEqual([]);
  });

  it("reads nothing for a project whose health read resolved no folder", async () => {
    const forge = [
      ...["ops/grafana/rules.json", "grafana/alert-rules.json", "grafana/pl/alert-rules.json"].map((path) => ({ method: "GET", url: fileUrl(path), ...NOT_FOUND })),
    ];
    const byName: FakeFetchRoute = { method: "GET", url: `${GRAFANA}/api/prometheus/grafana/api/v1/rules?folder_uid=alpha-app`, json: createRuleStatesAnswer([]) };
    const { grafana, scan } = scanWith({ forge, grafana: [byName] });
    await expect(scan()).resolves.toEqual({ observability: { status: "absent" }, logs: { status: "absent" } });
    expect(grafana.calls.some((call) => call.url === QUERY_URL)).toBe(false);
  });

  it("reads nothing when the health read is unknown", async () => {
    const { scan } = scanWith({ forge: withRulesFile, grafana: [{ method: "GET", url: STATES_URL, status: 401, json: {} }] });
    await expect(scan()).resolves.toEqual({ observability: { status: "unknown", reason: "backend_refused" }, logs: { status: "absent" } });
  });

  it("asks an unreachable backend once per scan for health and logs together", async () => {
    let calls = 0;
    const unreachable = () => {
      calls += 1;
      return Promise.reject(new TypeError("fetch failed"));
    };
    const forge = fakeFetch([{ method: "GET", url: fileUrl("ops/grafana/rules.json"), json: RULES, repeat: true }]);
    const adapters = createGrafanaAdapters(ENV, unreachable);
    const client = createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch });
    for (let round = 0; round < 2; round += 1) {
      for (const adapter of adapters) {
        await adapter.read({ client, project: PROJECT });
      }
    }
    expect(calls).toBe(1);
  });

  it("does not carry one project's folder over to the next project", async () => {
    const forge = fakeFetch([
      { method: "GET", url: fileUrl("ops/grafana/rules.json"), json: RULES },
      ...["ops/grafana/rules.json", "grafana/alert-rules.json", "grafana/pl/alert-rules.json"].map((path) => ({
        method: "GET",
        url: `${TEST_FORGE_API}/repos/example-org/beta-app/contents/${path}?ref=main`,
        ...NOT_FOUND,
      })),
    ]);
    const grafana = fakeFetch([
      healthyFolder,
      { method: "POST", url: QUERY_URL, json: createLogCountAnswer(3) },
      { method: "GET", url: `${GRAFANA}/api/prometheus/grafana/api/v1/rules?folder_uid=beta-app`, json: createRuleStatesAnswer([]) },
    ]);
    const [health, logs] = createGrafanaAdapters(ENV, grafana.fetch);
    const client = createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch });
    const beta = { owner: "example-org", name: "beta-app", branch: "main" };
    await health?.read({ client, project: PROJECT });
    await expect(logs?.read({ client, project: PROJECT })).resolves.toMatchObject({ status: "value", value: { count: 3 } });
    await health?.read({ client, project: beta });
    await expect(logs?.read({ client, project: beta })).resolves.toEqual({ status: "absent" });
  });
});

// GH-2: a folder an admin set by hand is the folder the logs follow; health turned off reads no logs either.
describe("the log errors of a project whose folder is set by hand", () => {
  function scanSet(grafanaRoutes: FakeFetchRoute[], healthFolder: { folderUid: string | null; isOff: boolean }) {
    const forge = fakeFetch(withRulesFile);
    const grafana = fakeFetch(grafanaRoutes);
    const adapters = createGrafanaAdapters(ENV, grafana.fetch);
    const client = createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch });
    const scan = async () => {
      const reads: Record<string, unknown> = {};
      for (const adapter of adapters) {
        reads[adapter.id] = await adapter.read({ client, project: { ...PROJECT, healthFolder } });
      }
      return reads;
    };
    return { grafana, scan };
  }

  it("counts the records of the folder set by hand, not of the folder the rules file names", async () => {
    const { grafana, scan } = scanSet(
      [
        {
          method: "GET",
          url: `${GRAFANA}/api/prometheus/grafana/api/v1/rules?folder_uid=omega-alerts`,
          json: createRuleStatesAnswer([{ uid: "omega-down", title: "Omega down", state: "inactive", folderUid: "omega-alerts" }]),
        },
        { method: "POST", url: QUERY_URL, json: createLogCountAnswer(3) },
      ],
      { folderUid: "omega-alerts", isOff: false },
    );
    await expect(scan()).resolves.toMatchObject({
      logs: { status: "value", value: { count: 3, exploreUrl: getExploreUrl(GRAFANA, "example-logs", "omega-alerts") } },
    });
    expect(grafana.calls.find((call) => call.url === QUERY_URL)?.json).toEqual(getLogErrorsQueryBody("example-logs", "omega-alerts"));
  });

  it("reads no logs when health is off", async () => {
    const { grafana, scan } = scanSet([], { folderUid: "omega-alerts", isOff: true });
    await expect(scan()).resolves.toEqual({ observability: { status: "absent" }, logs: { status: "absent" } });
    expect(grafana.calls).toHaveLength(0);
  });
});
