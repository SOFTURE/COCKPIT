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
