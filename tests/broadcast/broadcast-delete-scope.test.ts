import { describe, expect, it } from "vitest";
import { canDeleteBroadcast, getBroadcastDeleteScope } from "../../src/broadcast/broadcast-delete-scope.ts";

describe("getBroadcastDeleteScope", () => {
  it("lets an admin remove any broadcast", () => {
    expect(getBroadcastDeleteScope({ userId: "admin-1", isAdmin: true })).toEqual({ kind: "any" });
  });

  it("limits a teammate to the broadcasts they sent", () => {
    expect(getBroadcastDeleteScope({ userId: "member-1", isAdmin: false })).toEqual({ kind: "sender", userId: "member-1" });
  });
});

describe("canDeleteBroadcast", () => {
  it("offers the delete to an admin on another member's broadcast", () => {
    expect(canDeleteBroadcast({ userId: "admin-1", isAdmin: true }, { sentBy: "member-1" })).toBe(true);
  });

  it("offers the delete to the member who sent the broadcast", () => {
    expect(canDeleteBroadcast({ userId: "member-1", isAdmin: false }, { sentBy: "member-1" })).toBe(true);
  });

  it("hides the delete from a teammate on another member's broadcast", () => {
    expect(canDeleteBroadcast({ userId: "member-2", isAdmin: false }, { sentBy: "member-1" })).toBe(false);
  });
});
