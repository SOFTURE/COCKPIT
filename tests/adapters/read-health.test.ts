import { fakeFetch, type FakeFetchRoute } from "@softure-ai/testing";
import { describe, expect, it } from "vitest";
import { createForgeClient } from "../../src/forge/client.ts";
import { createObservabilityAdapter, getGrafanaSource } from "../../src/adapters/observability/observability-adapter.ts";
import { getFolderUidByName, RULES_FILE_PATHS } from "../../src/adapters/observability/find-grafana-folder.ts";
import { getAlertsUrl } from "../../src/adapters/observability/read-health.ts";
import { TEST_FORGE_API, type ScanAnswer } from "../support/fake-forge-routes.ts";
import { createRulesFile, createRuleStatesAnswer } from "../support/grafana-fixture.ts";

const GRAFANA = "https://grafana.example.test";
const GRAFANA_TOKEN = "grafana-secret-token";
const PROJECT = { owner: "example-org", name: "alpha-app", branch: "main" };
const fileUrl = (path: string) => `${TEST_FORGE_API}/repos/example-org/alpha-app/contents/${path}?ref=main`;
const RULES_URL = fileUrl("ops/grafana/rules.json");
const statesUrl = (folderUid: string) => `${GRAFANA}/api/prometheus/grafana/api/v1/rules?folder_uid=${folderUid}`;
const STATES_URL = statesUrl("alpha-alerts");
const NOT_FOUND: ScanAnswer = { status: 404, json: { message: "Not Found" } };
const ALPHA_ALERTS_URL = `${GRAFANA}/alerting/list?search=${encodeURIComponent('namespace:"alpha-alerts alerts"')}`;
const fileOrigin = (path = "ops/grafana/rules.json") => ({ source: { kind: "file", path }, folderTitle: "alpha-alerts alerts", folderUid: "alpha-alerts", alertsUrl: ALPHA_ALERTS_URL });
const RULES = createRulesFile("alpha-alerts", [
  { uid: "alpha-silent", title: "Alpha app silent" },
  { uid: "alpha-errors", title: "Alpha app logs errors" },
]);

function readWith(routes: { forge: FakeFetchRoute[]; grafana: FakeFetchRoute[] }, configured = true) {
  const forge = fakeFetch(routes.forge);
  const grafana = fakeFetch(routes.grafana);
  const source = configured ? getGrafanaSource({ GRAFANA_URL: GRAFANA, GRAFANA_TOKEN }, grafana.fetch) : null;
  const adapter = createObservabilityAdapter(source);
  const client = createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch });
  return { forge, grafana, read: () => adapter.read({ client, project: PROJECT }) };
}

const rulesFile = (answer: ScanAnswer): FakeFetchRoute[] => [{ method: "GET", url: RULES_URL, ...answer }];
const ruleStates = (answer: ScanAnswer): FakeFetchRoute[] => [{ method: "GET", url: STATES_URL, ...answer }];

describe("the observability adapter", () => {
  it("reads nothing while no backend is configured", async () => {
    const { forge, grafana, read } = readWith({ forge: [], grafana: [] }, false);
    await expect(read()).resolves.toEqual({ status: "absent" });
    expect(forge.calls).toHaveLength(0);
    expect(grafana.calls).toHaveLength(0);
  });

  it("needs both the backend URL and its token", () => {
    expect(getGrafanaSource({ GRAFANA_URL: GRAFANA })).toBeNull();
    expect(getGrafanaSource({ GRAFANA_TOKEN: " " , GRAFANA_URL: GRAFANA })).toBeNull();
    expect(getGrafanaSource({ GRAFANA_URL: ` ${GRAFANA} `, GRAFANA_TOKEN })).toMatchObject({ url: GRAFANA, token: GRAFANA_TOKEN });
  });

  it("is absent for a project with neither a rules file nor a folder by its name", async () => {
    const { forge, grafana, read } = readWith({
      forge: RULES_FILE_PATHS.map((path) => ({ method: "GET", url: fileUrl(path), ...NOT_FOUND })),
      grafana: [{ method: "GET", url: statesUrl("alpha-app"), json: createRuleStatesAnswer([]) }],
    });
    await expect(read()).resolves.toEqual({ status: "absent" });
    expect(forge.calls.map((call) => call.url)).toEqual(RULES_FILE_PATHS.map(fileUrl));
    expect(grafana.calls).toHaveLength(1);
  });

  it("is unhealthy while any of the project's rules fires, naming the firing ones", async () => {
    const { grafana, read } = readWith({
      forge: rulesFile({ json: RULES }),
      grafana: ruleStates({
        json: createRuleStatesAnswer([
          { uid: "alpha-silent", title: "Alpha app silent", state: "firing", folderUid: "alpha-alerts" },
          { uid: "alpha-errors", title: "Alpha app logs errors", state: "pending", folderUid: "alpha-alerts" },
        ]),
      }),
    });
    await expect(read()).resolves.toEqual({ status: "value", value: { kind: "unhealthy", firing: ["Alpha app silent"], origin: fileOrigin() } });
    expect(grafana.calls[0]?.headers.authorization).toBe(`Bearer ${GRAFANA_TOKEN}`);
  });

  it("is healthy when none of its rules fires (pending, inactive, recovering)", async () => {
    const { read } = readWith({
      forge: rulesFile({ json: RULES }),
      grafana: ruleStates({
        json: createRuleStatesAnswer([
          { uid: "alpha-silent", title: "Alpha app silent", state: "pending", folderUid: "alpha-alerts" },
          { uid: "alpha-errors", title: "Alpha app logs errors", state: "inactive", folderUid: "alpha-alerts" },
        ]),
      }),
    });
    await expect(read()).resolves.toEqual({ status: "value", value: { kind: "healthy", rules: 2, origin: fileOrigin() } });
  });

  it("ignores rules of other folders, which a Grafana before 11.4 also returns", async () => {
    const { read } = readWith({
      forge: rulesFile({ json: RULES }),
      grafana: ruleStates({
        json: createRuleStatesAnswer([
          { uid: "alpha-silent", title: "Alpha app silent", state: "inactive", folderUid: "alpha-alerts" },
          { uid: "beta-silent", title: "Beta app silent", state: "firing", folderUid: "beta-alerts" },
        ]),
      }),
    });
    await expect(read()).resolves.toEqual({ status: "value", value: { kind: "healthy", rules: 1, origin: fileOrigin() } });
  });

  it("matches a rule by its uid when Grafana does not name its folder", async () => {
    const answer = { data: { groups: [{ name: "alpha", rules: [{ uid: "alpha-errors", name: "Alpha app logs errors", state: "Alerting" }] }] } };
    const { read } = readWith({ forge: rulesFile({ json: RULES }), grafana: ruleStates({ json: answer }) });
    await expect(read()).resolves.toEqual({
      status: "value",
      value: { kind: "unhealthy", firing: ["Alpha app logs errors"], origin: { ...fileOrigin(), folderTitle: "alpha-alerts alerts" } },
    });
  });

  it("counts every rule of the folder, also those its rules file does not list", async () => {
    const { read } = readWith({
      forge: rulesFile({ json: RULES }),
      grafana: ruleStates({
        json: createRuleStatesAnswer([
          { uid: "alpha-silent", title: "Alpha app silent", state: "inactive", folderUid: "alpha-alerts" },
          { uid: "alpha-added-by-hand", title: "Alpha app slow", state: "firing", folderUid: "alpha-alerts" },
        ]),
      }),
    });
    await expect(read()).resolves.toEqual({ status: "value", value: { kind: "unhealthy", firing: ["Alpha app slow"], origin: fileOrigin() } });
  });

  it.each(RULES_FILE_PATHS.map((path, index) => [path, index] as const))("reads the folder a rules file at %s names", async (path, index) => {
    const misses = RULES_FILE_PATHS.slice(0, index).map((earlier) => ({ method: "GET", url: fileUrl(earlier), ...NOT_FOUND }));
    const { forge, read } = readWith({
      forge: [...misses, { method: "GET", url: fileUrl(path), json: RULES }],
      grafana: ruleStates({ json: createRuleStatesAnswer([{ uid: "alpha-silent", title: "Alpha app silent", state: "inactive", folderUid: "alpha-alerts" }]) }),
    });
    await expect(read()).resolves.toEqual({ status: "value", value: { kind: "healthy", rules: 1, origin: fileOrigin(path) } });
    expect(forge.calls).toHaveLength(index + 1);
  });

  it("takes the first rules file found and reads no later path", async () => {
    const { forge, grafana, read } = readWith({
      forge: [{ method: "GET", url: fileUrl("ops/grafana/rules.json"), json: RULES }],
      grafana: ruleStates({ json: createRuleStatesAnswer([{ uid: "alpha-silent", title: "Alpha app silent", state: "inactive", folderUid: "alpha-alerts" }]) }),
    });
    await expect(read()).resolves.toMatchObject({ status: "value", value: { origin: fileOrigin() } });
    expect(forge.calls).toHaveLength(1);
    expect(grafana.calls[0]?.url).toBe(STATES_URL);
  });

  it("without a rules file reads the folder named after the repository, with its title from Grafana", async () => {
    const { grafana, read } = readWith({
      forge: RULES_FILE_PATHS.map((path) => ({ method: "GET", url: fileUrl(path), ...NOT_FOUND })),
      grafana: [
        {
          method: "GET",
          url: statesUrl("alpha-app"),
          json: createRuleStatesAnswer([
            { uid: "a1", title: "Alpha down", state: "Alerting", folderUid: "alpha-app" },
            { uid: "a2", title: "Alpha slow", state: "inactive", folderUid: "alpha-app" },
          ]),
        },
      ],
    });
    await expect(read()).resolves.toEqual({
      status: "value",
      value: {
        kind: "unhealthy",
        firing: ["Alpha down"],
        origin: { source: { kind: "name" }, folderTitle: "alpha-app alerts", folderUid: "alpha-app", alertsUrl: getAlertsUrl(GRAFANA, "alpha-app alerts") },
      },
    });
    expect(grafana.calls).toHaveLength(1);
  });

  it("is absent when the backend fails for a project without a rules file", async () => {
    const { read } = readWith({
      forge: RULES_FILE_PATHS.map((path) => ({ method: "GET", url: fileUrl(path), ...NOT_FOUND })),
      grafana: [{ method: "GET", url: statesUrl("alpha-app"), status: 401, json: { message: "Unauthorized" } }],
    });
    await expect(read()).resolves.toEqual({ status: "absent" });
  });

  it("does not fall back to the name after an invalid rules file", async () => {
    const { forge, grafana, read } = readWith({ forge: rulesFile({ json: { folder: { uid: "" } } }), grafana: [] });
    await expect(read()).resolves.toEqual({ status: "unknown", reason: "rules_invalid" });
    expect(forge.calls).toHaveLength(1);
    expect(grafana.calls).toHaveLength(0);
  });

  it("is unknown when the folder its rules file names holds no rule in the backend", async () => {
    const { read } = readWith({ forge: rulesFile({ json: RULES }), grafana: ruleStates({ json: createRuleStatesAnswer([]) }) });
    await expect(read()).resolves.toEqual({ status: "unknown", reason: "rules_not_applied" });
  });

  it.each([
    ["an invalid rules file", rulesFile({ json: { folder: { uid: "" } } }), "rules_invalid"],
    ["a refused rules file", rulesFile({ status: 403, json: { message: "Forbidden" } }), "rules_unreadable"],
    ["an unavailable forge", rulesFile({ status: 502, json: {} }), "rules_unreadable"],
  ])("is unknown for %s", async (_label, forge, reason) => {
    const { grafana, read } = readWith({ forge, grafana: [] });
    await expect(read()).resolves.toEqual({ status: "unknown", reason });
    expect(grafana.calls).toHaveLength(0);
  });

  it.each([
    ["refuses the token", { status: 401, json: { message: "Unauthorized" } }, "backend_refused"],
    ["is forbidden", { status: 403, json: { message: "Forbidden" } }, "backend_refused"],
    ["is down", { status: 503, json: {} }, "backend_unavailable"],
    ["answers something else", { json: { data: { alerts: [] } } }, "backend_invalid_answer"],
  ])("is unknown when the backend %s, without the token in the reason", async (_label, answer, reason) => {
    const { read } = readWith({ forge: rulesFile({ json: RULES }), grafana: ruleStates(answer) });
    const result = await read();
    expect(result).toEqual({ status: "unknown", reason });
    expect(JSON.stringify(result)).not.toContain(GRAFANA_TOKEN);
  });

  it("passes a forge rate limit on, so the scan stops", async () => {
    const { read } = readWith({
      forge: rulesFile({ status: 429, json: { message: "slow down" }, headers: { "retry-after": "30" } }),
      grafana: [],
    });
    await expect(read()).resolves.toEqual({ status: "rate_limited", retryAfterSeconds: 30 });
  });

  it("asks an unreachable backend once per scan, then reports it unavailable at once", async () => {
    const forge = fakeFetch([{ method: "GET", url: RULES_URL, json: RULES, repeat: true }]);
    let calls = 0;
    const unreachable = () => {
      calls += 1;
      return Promise.reject(new TypeError("fetch failed"));
    };
    const adapter = createObservabilityAdapter(getGrafanaSource({ GRAFANA_URL: GRAFANA, GRAFANA_TOKEN }, unreachable));
    const client = createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch });
    await expect(adapter.read({ client, project: PROJECT })).resolves.toEqual({ status: "unknown", reason: "backend_unavailable" });
    await expect(adapter.read({ client, project: PROJECT })).resolves.toEqual({ status: "unknown", reason: "backend_unavailable" });
    expect(calls).toBe(1);
  });
});

// GH-2: an admin's setting wins over the rules file and the name; off reads nothing; cleared falls back to GH-1.
describe("the observability adapter with a folder set by hand", () => {
  function readSet(routes: { forge: FakeFetchRoute[]; grafana: FakeFetchRoute[] }, healthFolder: { folderUid: string | null; isOff: boolean }) {
    const forge = fakeFetch(routes.forge);
    const grafana = fakeFetch(routes.grafana);
    const adapter = createObservabilityAdapter(getGrafanaSource({ GRAFANA_URL: GRAFANA, GRAFANA_TOKEN }, grafana.fetch));
    const client = createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch });
    return { forge, grafana, read: () => adapter.read({ client, project: { ...PROJECT, healthFolder } }) };
  }
  const OMEGA_RULES = createRuleStatesAnswer([
    { uid: "o1", title: "Omega down", state: "firing", folderUid: "omega-alerts" },
    { uid: "o2", title: "Omega slow", state: "inactive", folderUid: "omega-alerts" },
  ]);

  it("reads the folder set by hand without reading the rules file, which it wins over", async () => {
    const { forge, grafana, read } = readSet({ forge: rulesFile({ json: RULES }), grafana: [{ method: "GET", url: statesUrl("omega-alerts"), json: OMEGA_RULES }] }, { folderUid: "omega-alerts", isOff: false });
    await expect(read()).resolves.toEqual({
      status: "value",
      value: {
        kind: "unhealthy",
        firing: ["Omega down"],
        origin: { source: { kind: "set", folderUid: "omega-alerts" }, folderTitle: "omega-alerts alerts", folderUid: "omega-alerts", alertsUrl: getAlertsUrl(GRAFANA, "omega-alerts alerts") },
      },
    });
    expect(forge.calls).toHaveLength(0);
    expect(grafana.calls.map((call) => call.url)).toEqual([statesUrl("omega-alerts")]);
  });

  it("is unknown when the folder set by hand holds no rule, or when the backend fails for it", async () => {
    const empty = readSet({ forge: [], grafana: [{ method: "GET", url: statesUrl("omega-alerts"), json: createRuleStatesAnswer([]) }] }, { folderUid: "omega-alerts", isOff: false });
    await expect(empty.read()).resolves.toEqual({ status: "unknown", reason: "folder_empty" });
    const refused = readSet({ forge: [], grafana: [{ method: "GET", url: statesUrl("omega-alerts"), status: 401, json: { message: "Unauthorized" } }] }, { folderUid: "omega-alerts", isOff: false });
    await expect(refused.read()).resolves.toEqual({ status: "unknown", reason: "backend_refused" });
  });

  it("reads nothing when health is off, whatever folder is set", async () => {
    for (const folderUid of [null, "omega-alerts"]) {
      const { forge, grafana, read } = readSet({ forge: [], grafana: [] }, { folderUid, isOff: true });
      await expect(read()).resolves.toEqual({ status: "absent" });
      expect(forge.calls).toHaveLength(0);
      expect(grafana.calls).toHaveLength(0);
    }
  });

  it("falls back to the rules file when the folder is cleared", async () => {
    const { grafana, read } = readSet({ forge: rulesFile({ json: RULES }), grafana: ruleStates({ json: createRuleStatesAnswer([{ uid: "alpha-silent", title: "Alpha app silent", state: "inactive", folderUid: "alpha-alerts" }]) }) }, { folderUid: null, isOff: false });
    await expect(read()).resolves.toEqual({ status: "value", value: { kind: "healthy", rules: 1, origin: fileOrigin() } });
    expect(grafana.calls[0]?.url).toBe(STATES_URL);
  });
});

describe("the Grafana folder of a repository", () => {
  it.each([
    ["alpha-app", "alpha-app"],
    ["MY_APP", "my-app"],
    ["Example_Web.Shop", "example-web-shop"],
    ["_edge__name_", "edge-name"],
  ])("names %s's folder %s", (name, folderUid) => {
    expect(getFolderUidByName(name)).toBe(folderUid);
  });

  it("links the folder's alert list, quoting a title with a space", () => {
    expect(getAlertsUrl(`${GRAFANA}/`, "alpha-app")).toBe(`${GRAFANA}/alerting/list?search=namespace%3Aalpha-app`);
    expect(getAlertsUrl(GRAFANA, "Alpha app")).toBe(`${GRAFANA}/alerting/list?search=${encodeURIComponent('namespace:"Alpha app"')}`);
  });
});
