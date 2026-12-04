import { describe, expect, it } from "vitest";
import type { HistoryRow } from "../../src/inbox/build-inbox.ts";
import { ANSWERED_KEEP_DAYS, getRecentHistory, INBOX_HISTORY_PATH, isLegacyHistoryView } from "../../src/inbox/inbox-view.ts";

const NOW = new Date("2026-12-10T12:00:00Z");

function answer(issueNumber: number, answeredAt: string): HistoryRow {
  return {
    projectName: "example-org/demo-app",
    entryText: `Entry ${String(issueNumber)}`,
    entryKind: "decision",
    answer: "yes",
    note: null,
    answeredBy: "owner@example.com",
    answeredAt: new Date(answeredAt),
    issueNumber,
    issueUrl: `https://forge.example/example-org/demo-app/issues/${String(issueNumber)}`,
    done: true,
  };
}

describe("getRecentHistory", () => {
  it("keeps the answers given within the last 7 days, newest first as given", () => {
    const history = [answer(3, "2026-12-10T08:00:00Z"), answer(2, "2026-12-05T12:00:00Z"), answer(1, "2026-12-01T12:00:00Z")];
    expect(getRecentHistory(history, NOW).map((row) => row.issueNumber)).toEqual([3, 2]);
  });

  it("still shows an answer exactly 7 days old and hides one a millisecond older", () => {
    const history = [answer(2, "2026-12-03T12:00:00.000Z"), answer(1, "2026-12-03T11:59:59.999Z")];
    expect(ANSWERED_KEEP_DAYS).toBe(7);
    expect(getRecentHistory(history, NOW).map((row) => row.issueNumber)).toEqual([2]);
  });

  it("returns nothing when every answer is older than a week or there are none", () => {
    expect(getRecentHistory([answer(1, "2026-11-20T12:00:00Z")], NOW)).toEqual([]);
    expect(getRecentHistory([], NOW)).toEqual([]);
  });
});

describe("isLegacyHistoryView", () => {
  it("sends only the old Answered earlier tab address to the history page", () => {
    expect(isLegacyHistoryView("answered")).toBe(true);
    expect(isLegacyHistoryView("inbox")).toBe(false);
    expect(isLegacyHistoryView(undefined)).toBe(false);
    expect(isLegacyHistoryView("unknown")).toBe(false);
    expect(isLegacyHistoryView(["answered", "inbox"])).toBe(false);
  });
});

describe("INBOX_HISTORY_PATH", () => {
  it("is a page below the inbox, so the sidebar keeps Inbox active there", () => {
    expect(INBOX_HISTORY_PATH).toBe("/inbox/history");
  });
});
