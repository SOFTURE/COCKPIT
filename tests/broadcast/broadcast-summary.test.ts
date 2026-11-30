// The summary line of a broadcast: an issue broadcast counts its sends, a workflow broadcast its runs (WD-3).
import { describe, expect, it } from "vitest";
import { getMessages } from "../../messages/index.ts";
import { getBroadcastSummary } from "../../src/broadcast/broadcast-summary.ts";

const COUNTS = { sending: 1, sent: 2, dispatched: 0, done: 3, failed: 1 };

describe("getBroadcastSummary", () => {
  it("counts an issue broadcast's sends as before", () => {
    expect(getBroadcastSummary(getMessages("en").broadcast, { counts: COUNTS, runCounts: null })).toBe("3 sent · 3 done · 1 failed");
  });

  it("counts a workflow broadcast's runs, naming the cancelled ones only when there are any", () => {
    const copy = getMessages("en").broadcast;
    expect(getBroadcastSummary(copy, { counts: COUNTS, runCounts: { passed: 2, running: 1, failed: 1, cancelled: 0 } })).toBe("2 passed · 1 running · 1 failed");
    expect(getBroadcastSummary(copy, { counts: COUNTS, runCounts: { passed: 0, running: 0, failed: 0, cancelled: 2 } })).toBe("0 passed · 0 running · 0 failed · 2 cancelled");
  });
});
