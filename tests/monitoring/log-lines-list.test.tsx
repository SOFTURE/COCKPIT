// MON-2: each log line is a folding row: its message on one line, the time in the app's time zone and the service under
// it, the level as a badge in the danger or warning tone; opened, the whole message and a table with the exact time.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getMessages } from "../../messages/index.ts";
import { LogLinesList } from "../../src/monitoring/log-lines-list.tsx";

const copy = getMessages("en").monitoring;
const AT = Date.parse("2026-12-02T13:05:09Z");

function render(lines: Parameters<typeof LogLinesList>[0]["lines"]) {
  return renderToStaticMarkup(<LogLinesList lines={lines} copy={copy.lines} levels={copy.series} locale="en-GB" timeZone="Europe/Warsaw" />);
}

describe("the log lines list", () => {
  it("draws a row per line, newest first as given, with the level, time, service and message", () => {
    const markup = render([
      { id: "b", at: AT, level: "error", service: "alpha-worker", message: "read failed\n  at step one", isCut: false },
      { id: "a", at: AT - 1_000, level: "warn", service: null, message: "slow answer", isCut: false },
    ]);
    expect(markup).toContain('aria-label="Latest ERROR and WARN log lines"');
    expect(markup.indexOf('data-log-line="b"')).toBeLessThan(markup.indexOf('data-log-line="a"'));
    expect(markup).toMatch(/data-log-level="error"[^>]*>ERROR</);
    expect(markup).toMatch(/data-log-level="warn"[^>]*>WARN</);
    expect(markup).toContain(">2 Dec, 14:05:09<");
    expect(markup).toContain(">alpha-worker<");
    expect(markup).toContain(">no service<");
    expect(markup).toContain("read failed\n  at step one");
    expect(markup).toContain("<details");
    expect(markup).toContain('aria-label="Log line of 2 Dec, 14:05:09"');
  });

  it("says in the details when a message was cut", () => {
    expect(render([{ id: "c", at: AT, level: "error", service: "alpha-app", message: "x…", isCut: true }])).toContain("Cut after 2,000 characters");
    expect(render([{ id: "d", at: AT, level: "error", service: "alpha-app", message: "x", isCut: false }])).not.toContain("Cut after");
  });
});
