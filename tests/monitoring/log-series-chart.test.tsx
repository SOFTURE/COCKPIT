// MON-1: the chart labels hours in the app's time zone (every 6 hours over 24 hours, each midnight over 7 days), draws
// ERROR and WARN in the danger and warning tones, and carries every hour in its hidden table.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getMessages } from "../../messages/index.ts";
import { createHourRangeFormatter, createHourTickFormatter, pickHourTicks } from "../../src/monitoring/hour-ticks.ts";
import { LogSeriesChart } from "../../src/monitoring/log-series-chart.tsx";

const HOUR = 3_600_000;
const END = Date.parse("2026-12-02T14:00:00Z");
const ZONE = "Europe/Warsaw";
const hours = (count: number) => Array.from({ length: count }, (_, index) => END - (count - 1 - index) * HOUR);

describe("the hour ticks", () => {
  it("labels every 6th local hour over 24 hours", () => {
    const ticks = pickHourTicks(hours(24), "24h", ZONE);
    const format = createHourTickFormatter("24h", "en-GB", ZONE);
    expect(ticks.map(format)).toEqual(["18:00", "00:00", "06:00", "12:00"]);
  });

  it("labels each local midnight over 7 days", () => {
    const format = createHourTickFormatter("7d", "en-GB", ZONE);
    expect(pickHourTicks(hours(168), "7d", ZONE).map(format)).toEqual(["26 Nov", "27 Nov", "28 Nov", "29 Nov", "30 Nov", "1 Dec", "2 Dec"]);
  });

  it("reads a point as the hour it ends", () => {
    expect(createHourRangeFormatter("en-GB", ZONE)(END)).toBe("2 Dec, 14:00–15:00");
  });
});

describe("LogSeriesChart", () => {
  const copy = getMessages("en").monitoring;
  const points = hours(24).map((at, index) => ({ at, error: index === 23 ? 3 : 0, warn: index === 20 ? 9 : 0 }));

  it("draws both levels in their tones with a legend and a row per hour", () => {
    const html = renderToStaticMarkup(<LogSeriesChart title="Logs" points={points} window="24h" copy={copy} locale="en-GB" timeZone={ZONE} />);
    expect(html).toContain('data-monitoring-chart="24h"');
    expect(html).toMatch(/data-series="error"/);
    expect(html).toMatch(/data-series="warn"/);
    expect(html).toContain("sft-chart-tone-danger");
    expect(html).toContain("sft-chart-tone-warning");
    expect(html.match(/<tr>/g)).toHaveLength(25);
    expect(html).toContain("<th scope=\"col\">Hour</th>");
    expect(html).toContain(">06:00<");
  });
});
