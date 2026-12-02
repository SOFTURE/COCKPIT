// GH-1: the Production tab's health block says where the health was read (the folder and how it was found) and
// links the folder's alerts in Grafana; a read stored before GH-1 shows no Source row.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getMessages } from "../../messages/index.ts";
import { HealthDetails } from "../../src/adapters/observability/health-chip.tsx";
import { getHealthView } from "../../src/adapters/observability/health-view.ts";
import type { StoredAdapterRead } from "../../modules/adapters/reads.ts";

const ALERTS_URL = "https://grafana.example.test/alerting/list?search=namespace%3Aalpha-app";

function render(health: Parameters<typeof HealthDetails>[0]["health"], locale: "en" | "pl" = "en") {
  return renderToStaticMarkup(<HealthDetails health={health} copy={getMessages(locale).health} />);
}

describe("the health block on the Production tab", () => {
  it("names the folder and the rules file it came from, and links its alerts in Grafana", () => {
    const html = render({
      kind: "unhealthy",
      firing: ["Alpha down"],
      origin: { source: { kind: "file", path: "grafana/alert-rules.json" }, folderTitle: "Alpha alerts", alertsUrl: ALERTS_URL },
    });
    expect(html).toContain('data-detail="health-source"');
    expect(html).toContain(">Source<");
    expect(html).toContain('data-health-source="file"');
    expect(html).toContain("Folder Alpha alerts, from the rules file grafana/alert-rules.json");
    expect(html).toContain(`href="${ALERTS_URL.replaceAll("&", "&amp;")}"`);
    expect(html).toContain('rel="noreferrer"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain("Alerts in Grafana");
  });

  it("says when the folder was found by the repository name, in Polish too", () => {
    const origin = { source: { kind: "name" as const }, folderTitle: "alpha-app", alertsUrl: ALERTS_URL };
    expect(render({ kind: "healthy", rules: 2, origin })).toContain("Folder alpha-app, found by the repository name");
    const polish = render({ kind: "healthy", rules: 2, origin }, "pl");
    const copy = getMessages("pl").health;
    expect(copy.source).not.toBe(getMessages("en").health.source);
    expect(polish).toContain(`>${copy.source}<`);
    expect(polish).toContain(copy.sourceName.replace("{folder}", "alpha-app"));
    expect(polish).toContain(copy.alertsLink);
  });

  it("says when the folder was set by hand on the project's Settings (GH-2), in Polish too", () => {
    const origin = { source: { kind: "set" as const, folderUid: "omega-alerts" }, folderTitle: "Omega", alertsUrl: ALERTS_URL };
    const html = render({ kind: "healthy", rules: 2, origin });
    expect(html).toContain('data-health-source="set"');
    expect(html).toContain("Folder Omega, set by hand");
    expect(render({ kind: "healthy", rules: 2, origin }, "pl")).toContain(getMessages("pl").health.sourceSet.replace("{folder}", "Omega"));
    expect(render({ kind: "unknown", reason: "folder_empty" })).toContain("The folder set by hand on its Settings holds no alert rule");
  });

  it("shows no Source row for a read stored before the source was kept, nor for an unknown health", () => {
    expect(render({ kind: "healthy", rules: 2 })).not.toContain("health-source");
    expect(render({ kind: "unknown", reason: "rules_not_applied" })).not.toContain("health-source");
  });

  it("reads a stored value with its origin back from the adapter reads", () => {
    const origin = { source: { kind: "file", path: "ops/grafana/rules.json" }, folderTitle: "Alpha alerts", alertsUrl: ALERTS_URL };
    const reads: StoredAdapterRead[] = [
      { key: "example-org/alpha-app", adapter: "observability", status: "value", value: { kind: "healthy", rules: 1, origin }, readAt: new Date(0) },
    ];
    expect(getHealthView(reads, "example-org/alpha-app")).toEqual({ kind: "healthy", rules: 1, origin });
  });
});

describe("the health row on the Production tab", () => {
  const origin = { source: { kind: "file" as const, path: "ops/grafana/rules.json" }, folderTitle: "Alpha", alertsUrl: ALERTS_URL };
  const logErrorsCopy = getMessages("en").logErrors;

  function renderWithLogs(health: Parameters<typeof HealthDetails>[0]["health"]) {
    return renderToStaticMarkup(
      <HealthDetails health={health} copy={getMessages("en").health} logErrors={{ kind: "counted", count: 0, windowHours: 24, exploreUrl: ALERTS_URL }} logErrorsCopy={logErrorsCopy} />,
    );
  }

  it("shows Health and its badge on one row of the detail table, with the hint beside the badge and no heading", () => {
    const html = render({ kind: "healthy", rules: 5, origin });
    expect(html).not.toContain("<h2");
    expect(html).toMatch(/data-detail="health"[^]*>Health<[^]*data-health="healthy"[^]*>Healthy<[^]*None of its 5 alert rules fires\./);
    expect(html).toContain('aria-label="Health"');
  });

  it("lists the rows as Health, Source, then Log errors", () => {
    const html = renderWithLogs({ kind: "healthy", rules: 5, origin });
    const order = ["health", "health-source", "log-errors"].map((key) => html.indexOf(`data-detail="${key}"`));
    expect(order.every((index) => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("puts the firing alerts and the unknown reason in the health row", () => {
    expect(render({ kind: "unhealthy", firing: ["Alpha down", "Alpha slow"], origin })).toMatch(/data-detail="health"[^]*Unhealthy[^]*Alpha down, Alpha slow/);
    expect(render({ kind: "unknown", reason: "backend_unavailable" })).toMatch(/data-detail="health"[^]*data-health="unknown"[^]*The observability backend did not answer\./);
  });

  it("shows no health row when the project has no health source but has log errors", () => {
    const html = renderWithLogs({ kind: "none" });
    expect(html).not.toContain('data-detail="health"');
    expect(html).toContain('data-detail="log-errors"');
  });
});
