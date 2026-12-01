// GH-4: the Production tab's health block counts the project's log errors of the last 24 hours, with a link to them
// in Grafana; the count has the danger tone above zero only, and a failed query shows unknown with its reason.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getMessages } from "../../messages/index.ts";
import type { StoredAdapterRead } from "../../modules/adapters/reads.ts";
import { getLogErrorsView, type LogErrorsView } from "../../src/adapters/log-errors/log-errors-view.ts";
import { HealthDetails } from "../../src/adapters/observability/health-chip.tsx";
import type { HealthView } from "../../src/adapters/observability/health-view.ts";

const EXPLORE_URL = "https://grafana.example.test/explore?schemaVersion=1&orgId=1&panes=%7B%7D";
const HEALTHY: HealthView = { kind: "healthy", rules: 2 };
const READ_AT = new Date(0);

function render(logErrors: LogErrorsView, health: HealthView = HEALTHY, locale: "en" | "pl" = "en") {
  const messages = getMessages(locale);
  return renderToStaticMarkup(<HealthDetails health={health} copy={messages.health} logErrors={logErrors} logErrorsCopy={messages.logErrors} />);
}

describe("the log errors row on the Production tab", () => {
  it("shows the count with the danger tone and links the records in Grafana", () => {
    const html = render({ kind: "counted", count: 12, windowHours: 24, exploreUrl: EXPLORE_URL });
    expect(html).toContain('data-detail="log-errors"');
    expect(html).toContain(">Log errors (24 h)<");
    expect(html).toMatch(/data-tone="danger"[^>]*data-log-errors="12"|data-log-errors="12"[^>]*data-tone="danger"/);
    expect(html).toContain('title="12 ERROR or FATAL log records in the last 24 hours."');
    expect(html).toContain(`href="${EXPLORE_URL.replaceAll("&", "&amp;")}"`);
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noreferrer"');
    expect(html).toContain("Show in Grafana");
  });

  it("shows zero without the danger tone", () => {
    const html = render({ kind: "counted", count: 0, windowHours: 24, exploreUrl: EXPLORE_URL });
    expect(html).toMatch(/data-tone="muted"[^>]*data-log-errors="0"|data-log-errors="0"[^>]*data-tone="muted"/);
    expect(html).not.toContain('data-tone="danger"');
  });

  it("shows unknown with the reason of a failed query, in Polish too", () => {
    const html = render({ kind: "unknown", reason: "logs_query_failed" });
    expect(html).toContain('data-log-errors="unknown"');
    expect(html).toContain("The observability backend rejected the query: check GRAFANA_LOGS_DATASOURCE_UID.");
    expect(html).not.toContain("Show in Grafana");
    const polish = getMessages("pl").logErrors;
    expect(polish.label).not.toBe(getMessages("en").logErrors.label);
    const polishHtml = render({ kind: "unknown", reason: "logs_refused" }, HEALTHY, "pl");
    expect(polishHtml).toContain(`>${polish.label}<`);
    expect(polishHtml).toContain(polish.unknownReasons.logs_refused);
  });

  it("shows nothing without a logs read, and the block when only logs report", () => {
    expect(render({ kind: "none" })).not.toContain("log-errors");
    expect(render({ kind: "none" }, { kind: "none" })).toBe("");
    const onlyLogs = render({ kind: "counted", count: 1, windowHours: 24, exploreUrl: EXPLORE_URL }, { kind: "none" });
    expect(onlyLogs).toContain('data-detail="log-errors"');
    expect(onlyLogs).not.toContain("data-health=");
  });

  it("never changes the health chip", () => {
    const html = render({ kind: "counted", count: 40, windowHours: 24, exploreUrl: EXPLORE_URL });
    expect(html).toContain('data-health="healthy"');
  });
});

describe("the stored logs read", () => {
  const read = (fields: Partial<StoredAdapterRead>): StoredAdapterRead[] =>
    [{ key: "example-org/alpha-app", adapter: "logs", status: "absent", readAt: READ_AT, ...fields } as StoredAdapterRead];

  it("reads a count, an unknown reason and nothing back", () => {
    expect(getLogErrorsView(read({ status: "value", value: { count: 5, windowHours: 24, exploreUrl: EXPLORE_URL } } as never), "example-org/alpha-app")).toEqual({
      kind: "counted",
      count: 5,
      windowHours: 24,
      exploreUrl: EXPLORE_URL,
    });
    expect(getLogErrorsView(read({ status: "unknown", reason: "logs_refused" } as never), "example-org/alpha-app")).toEqual({ kind: "unknown", reason: "logs_refused" });
    expect(getLogErrorsView(read({ status: "unknown", reason: "new_reason" } as never), "example-org/alpha-app")).toEqual({ kind: "unknown", reason: "other" });
    expect(getLogErrorsView(read({}), "example-org/alpha-app")).toEqual({ kind: "none" });
    expect(getLogErrorsView(read({ status: "value", value: { count: -1 } } as never), "example-org/alpha-app")).toEqual({ kind: "unknown", reason: "other" });
    expect(getLogErrorsView([], "example-org/alpha-app")).toEqual({ kind: "none" });
  });
});
