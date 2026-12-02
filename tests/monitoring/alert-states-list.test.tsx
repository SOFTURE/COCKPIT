// MON-3: each alert rule is a folding row: its title, since when it is in its state, the state as a badge in its tone;
// opened, the state, the exact time and its state changes, or why there are none.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getMessages } from "../../messages/index.ts";
import { AlertStatesList } from "../../src/monitoring/alert-states-list.tsx";

const copy = getMessages("en").monitoring.alerts;
const AT = Date.parse("2026-12-02T13:05:09Z");

function render(rules: Parameters<typeof AlertStatesList>[0]["rules"]) {
  return renderToStaticMarkup(<AlertStatesList rules={rules} copy={copy} locale="en-GB" timeZone="Europe/Warsaw" />);
}

describe("the alert rules list", () => {
  it("draws a row per rule in the given order, with its state badge, since-when and history", () => {
    const markup = render([
      { id: "b", title: "Beta app silent", state: "firing", since: AT, history: [{ at: AT, from: "pending", to: "firing" }] },
      { id: "a", title: "Alpha error series", state: "no_data", since: null, history: [] },
    ]);
    expect(markup).toContain('aria-label="Alert rules of the project&#x27;s Grafana folder"');
    expect(markup.indexOf('data-alert-rule="b"')).toBeLessThan(markup.indexOf('data-alert-rule="a"'));
    expect(markup).toMatch(/data-alert-state="firing"[^>]*>Firing</);
    expect(markup).toMatch(/data-alert-state="no_data"[^>]*>No data</);
    expect(markup).toContain(">Since 2 Dec, 14:05<");
    expect(markup).toContain(">Since: unknown<");
    expect(markup).toContain("Pending → Firing");
    expect(markup).toContain("No state change in the last 30 days.");
    expect(markup).toContain('aria-label="State changes of Beta app silent"');
  });

  it("says when Grafana did not give a rule's history", () => {
    expect(render([{ id: "c", title: "Gamma", state: "normal", since: AT, history: null }])).toContain("Grafana did not give this rule&#x27;s history.");
  });
});
