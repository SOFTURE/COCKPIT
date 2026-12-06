import { describe, expect, it } from "vitest";
import { placePlanItem, type PlaceInput } from "../../src/plan/place-plan-item.ts";

function place(status: string, overrides: Partial<PlaceInput> = {}) {
  return placePlanItem({ kind: "queued", status, hasPromotion: false, isPicked: false, ...overrides });
}

describe("placePlanItem", () => {
  const notStarted = ["proposed", "ready", "blocked", "blocked (owner: paste the links)"];

  it.each(notStarted)("puts a queued %s item without a promotion or pick in Backlog", (status) => {
    expect(place(status)).toBe("backlog");
  });

  it.each(notStarted)("puts a queued %s item with an open promotion in Sent", (status) => {
    expect(place(status, { hasPromotion: true })).toBe("sent");
  });

  it.each(notStarted)("puts an active roadmap's %s item in Sent, promotion or not", (status) => {
    expect(place(status, { kind: "active" })).toBe("sent");
    expect(place(status, { kind: "active", hasPromotion: true })).toBe("sent");
  });

  it.each(notStarted)("puts a picked queued %s item in Next", (status) => {
    expect(place(status, { isPicked: true })).toBe("next");
  });

  it("lets an open promotion win over a pick", () => {
    expect(place("ready", { isPicked: true, hasPromotion: true })).toBe("sent");
    expect(place("ready", { isPicked: true, kind: "active" })).toBe("sent");
  });

  it.each(["in_progress", "in_progress (implement 1/2)", "ready_to_merge", "ready_to_merge (PR #4)"])("puts %s in In progress for both kinds", (status) => {
    expect(place(status)).toBe("in_progress");
    expect(place(status, { kind: "active", hasPromotion: true, isPicked: true })).toBe("in_progress");
  });

  it.each(["done", "done_code", "done_code (waiting: release)"])("leaves %s off the board for both kinds", (status) => {
    expect(place(status)).toBeNull();
    expect(place(status, { kind: "active", isPicked: true })).toBeNull();
  });

  it.each(["carried (to roadmaps/roadmap-later.md LT-4)", "carried", "dropped (owner, 2026-11-30)", "dropped"])("leaves %s off the board", (status) => {
    expect(place(status)).toBeNull();
    expect(place(status, { kind: "active", hasPromotion: true, isPicked: true })).toBeNull();
  });

  it("treats an unknown or empty status as not started", () => {
    expect(place("someday")).toBe("backlog");
    expect(place("")).toBe("backlog");
    expect(place("", { kind: "active" })).toBe("sent");
  });
});
