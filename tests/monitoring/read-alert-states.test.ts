// MON-3: every rule of the project's folder becomes a row with the most severe of its rule state, health and instance
// states, since when it is in that state, and its last state changes from Grafana's state history API (newest first, at
// most 10, a refused history leaves the row without one), firing first. The rules read fails as a code only.
import { fakeFetch } from "@softure-ai/testing";
import { describe, expect, it } from "vitest";
import type { GrafanaRuleState } from "../../src/adapters/observability/grafana-rules.ts";
import { ALERT_HISTORY_LIMIT } from "../../src/monitoring/alert-states.ts";
import { getHistoryChanges, getRuleHistoryUrl, getRuleSince, getRuleState, readAlertStates, sortAlertRows, toAlertState } from "../../src/monitoring/read-alert-states.ts";
import { createRuleHistoryAnswer, createRuleStatesAnswer, type FixtureRuleState } from "../support/grafana-fixture.ts";

const GRAFANA = "https://grafana.example.test";
const NOW = new Date("2026-12-02T14:37:12Z");
const MINUTE = 60_000;
const ago = (minutes: number) => new Date(NOW.getTime() - minutes * MINUTE).toISOString();

function rule(overrides: Partial<GrafanaRuleState> = {}): GrafanaRuleState {
  return { uid: "alpha-silent", title: "Alpha app silent", folderUid: "alpha-alerts", folderTitle: "alpha alerts", state: "inactive", health: "ok", activeAt: null, instances: [], ...overrides };
}

const RULES_URL = `${GRAFANA}/api/prometheus/grafana/api/v1/rules?folder_uid=alpha-alerts`;

function historyRoute(uid: string, json: unknown, status = 200) {
  return { method: "GET", url: new RegExp(`/api/v1/rules/history\\?ruleUID=${uid}&`), json, status };
}

describe("toAlertState", () => {
  it.each([
    ["Alerting", "firing"],
    ["firing", "firing"],
    ["Recovering", "firing"],
    ["Alerting (Error)", "firing"],
    ["Pending", "pending"],
    ["pending", "pending"],
    ["Error", "error"],
    ["Normal (Error)", "error"],
    ["error", "error"],
    ["NoData", "no_data"],
    ["Normal (NoData)", "no_data"],
    ["nodata", "no_data"],
    ["Normal", "normal"],
    ["Normal (MissingSeries)", "normal"],
    ["inactive", "normal"],
    ["ok", "normal"],
  ] as const)("reads %s as %s", (name, state) => {
    expect(toAlertState(name)).toBe(state);
  });

  it("names nothing for an unknown state or an empty one", () => {
    expect(toAlertState("Paused")).toBeNull();
    expect(toAlertState("")).toBeNull();
  });
});

describe("getRuleState", () => {
  it("is normal for a quiet rule, and the most severe of the rule state, its health and its instances otherwise", () => {
    expect(getRuleState(rule())).toBe("normal");
    expect(getRuleState(rule({ instances: [{ state: "Normal (NoData)", activeAt: ago(5) }] }))).toBe("no_data");
    expect(getRuleState(rule({ health: "nodata" }))).toBe("no_data");
    expect(getRuleState(rule({ health: "error" }))).toBe("error");
    expect(getRuleState(rule({ state: "pending", instances: [{ state: "Pending", activeAt: ago(3) }] }))).toBe("pending");
    expect(getRuleState(rule({ state: "firing", health: "error", instances: [{ state: "Normal", activeAt: ago(9) }, { state: "Alerting", activeAt: ago(2) }] }))).toBe("firing");
    expect(getRuleState(rule({ state: "recovering" }))).toBe("firing");
  });
});

describe("getRuleSince", () => {
  it("takes the earliest instance in the rule's state, ignoring Grafana's zero time", () => {
    const firing = rule({
      state: "firing",
      instances: [
        { state: "Alerting", activeAt: ago(10) },
        { state: "Alerting", activeAt: ago(30) },
        { state: "Normal", activeAt: ago(600) },
        { state: "Alerting", activeAt: "0001-01-01T00:00:00Z" },
      ],
    });
    expect(getRuleSince(firing, "firing", null)).toBe(NOW.getTime() - 30 * MINUTE);
  });

  it("falls back to the rule's own activeAt, then the newest change into the state, then unknown", () => {
    expect(getRuleSince(rule({ state: "pending", activeAt: ago(4) }), "pending", null)).toBe(NOW.getTime() - 4 * MINUTE);
    const history = [
      { at: NOW.getTime() - 20 * MINUTE, from: "firing" as const, to: "normal" as const },
      { at: NOW.getTime() - 90 * MINUTE, from: "normal" as const, to: "firing" as const },
    ];
    expect(getRuleSince(rule(), "normal", history)).toBe(NOW.getTime() - 20 * MINUTE);
    expect(getRuleSince(rule(), "normal", [])).toBeNull();
    expect(getRuleSince(rule(), "normal", null)).toBeNull();
  });
});

describe("getHistoryChanges", () => {
  it("reads the frame's columns by name into changes, newest first, leaving out reason-only changes", () => {
    const answer = createRuleHistoryAnswer("alpha-silent", [
      { at: 1_000, previous: "Normal", current: "Normal (NoData)" },
      { at: 3_000, previous: "Alerting", current: "Normal" },
      { at: 2_000, previous: "Pending", current: "Alerting" },
      { at: 4_000, previous: "Normal", current: "Normal (MissingSeries)" },
      { at: 500, previous: "Normal", current: "Paused" },
    ]);
    expect(getHistoryChanges(answer)).toEqual([
      { at: 3_000, from: "firing", to: "normal" },
      { at: 2_000, from: "pending", to: "firing" },
      { at: 1_000, from: "normal", to: "no_data" },
    ]);
  });

  it("reads a line sent as JSON text, and keeps at most the limit", () => {
    const answer = createRuleHistoryAnswer(
      "alpha-silent",
      Array.from({ length: 14 }, (_, index) => ({ at: index, previous: index % 2 === 0 ? "Normal" : "Alerting", current: index % 2 === 0 ? "Alerting" : "Normal" })),
    );
    const asText = { ...answer, data: { values: [answer.data.values[0], answer.data.values[1]?.map((line) => JSON.stringify(line)), answer.data.values[2]] } };
    const changes = getHistoryChanges(asText);
    expect(changes).toHaveLength(ALERT_HISTORY_LIMIT);
    expect(changes?.[0]).toEqual({ at: 13, from: "firing", to: "normal" });
  });

  it("is null for an answer that is not a history frame", () => {
    expect(getHistoryChanges({ message: "hello" })).toBeNull();
    expect(getHistoryChanges({ schema: { fields: [{ name: "other" }] }, data: { values: [[1]] } })).toBeNull();
  });
});

describe("getRuleHistoryUrl", () => {
  it("asks for one rule's last 10 changes over the last 30 days, in seconds", () => {
    const url = new URL(getRuleHistoryUrl(`${GRAFANA}/`, "alpha silent", NOW));
    expect(url.pathname).toBe("/api/v1/rules/history");
    const to = Math.floor(NOW.getTime() / 1000);
    expect(Object.fromEntries(url.searchParams)).toEqual({ ruleUID: "alpha silent", from: String(to - 30 * 86_400), to: String(to), limit: "10" });
  });
});

describe("sortAlertRows", () => {
  it("puts firing first, then error, pending, no data and normal, each by title", () => {
    const row = (title: string, state: "firing" | "error" | "pending" | "no_data" | "normal") => ({ id: title, title, state, since: null, history: null });
    const sorted = sortAlertRows([row("b normal", "normal"), row("a no data", "no_data"), row("z firing", "firing"), row("pending", "pending"), row("error", "error"), row("a firing", "firing")]);
    expect(sorted.map((entry) => entry.title)).toEqual(["a firing", "z firing", "error", "pending", "a no data", "b normal"]);
  });
});

describe("readAlertStates", () => {
  const STATES: FixtureRuleState[] = [
    { uid: "alpha-silent", title: "Alpha app silent", state: "inactive", folderUid: "alpha-alerts", instances: [{ state: "Normal", activeAt: ago(600) }] },
    { uid: "alpha-errors", title: "Alpha error series", state: "firing", folderUid: "alpha-alerts", instances: [{ state: "Alerting", activeAt: ago(12) }] },
    { uid: "beta-silent", title: "Beta app silent", state: "firing", folderUid: "beta-alerts" },
  ];

  it("lists the folder's rules only, firing first, with since-when and history; a refused history leaves it out", async () => {
    const grafana = fakeFetch([
      { method: "GET", url: RULES_URL, json: createRuleStatesAnswer(STATES) },
      historyRoute("alpha-errors", createRuleHistoryAnswer("alpha-errors", [{ at: NOW.getTime() - 12 * MINUTE, previous: "Normal", current: "Alerting" }])),
      historyRoute("alpha-silent", { message: "Forbidden" }, 403),
    ]);
    const read = await readAlertStates({ source: { url: GRAFANA, token: "grafana-secret-token", fetch: grafana.fetch }, folderUid: "alpha-alerts", now: NOW });
    expect(read).toEqual({
      ok: true,
      rules: [
        { id: "alpha-errors", title: "Alpha error series", state: "firing", since: NOW.getTime() - 12 * MINUTE, history: [{ at: NOW.getTime() - 12 * MINUTE, from: "normal", to: "firing" }] },
        { id: "alpha-silent", title: "Alpha app silent", state: "normal", since: NOW.getTime() - 600 * MINUTE, history: null },
      ],
    });
    expect(grafana.calls.every((call) => call.headers.authorization === "Bearer grafana-secret-token")).toBe(true);
    expect(grafana.unmatched).toEqual([]);
  });

  it("answers an empty list for a folder without rules", async () => {
    const grafana = fakeFetch([{ method: "GET", url: RULES_URL, json: createRuleStatesAnswer([]) }]);
    await expect(readAlertStates({ source: { url: GRAFANA, token: "t", fetch: grafana.fetch }, folderUid: "alpha-alerts", now: NOW })).resolves.toEqual({ ok: true, rules: [] });
  });

  it.each([
    ["refused", { status: 401, json: { message: "Unauthorized" } }],
    ["unavailable", { status: 503, json: { message: "down" } }],
    ["invalid_answer", { status: 200, json: { hello: "world" } }],
  ] as const)("fails as %s without asking for any history", async (kind, answer) => {
    const grafana = fakeFetch([{ method: "GET", url: RULES_URL, ...answer }]);
    const read = await readAlertStates({ source: { url: GRAFANA, token: "t", fetch: grafana.fetch }, folderUid: "alpha-alerts", now: NOW });
    expect(read).toEqual({ ok: false, kind });
    expect(grafana.calls).toHaveLength(1);
  });

  it("fails as unavailable when Grafana cannot be reached", async () => {
    const grafana = fakeFetch([{ method: "GET", url: RULES_URL, throws: new Error("connect ECONNREFUSED") }]);
    await expect(readAlertStates({ source: { url: GRAFANA, token: "t", fetch: grafana.fetch }, folderUid: "alpha-alerts", now: NOW })).resolves.toEqual({ ok: false, kind: "unavailable" });
  });
});
