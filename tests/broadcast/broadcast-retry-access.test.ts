import { describe, expect, it } from "vitest";
import { canRetryBroadcastSend } from "../../src/broadcast/broadcast-retry-access.ts";

const SENDER = "user-1";

describe("canRetryBroadcastSend", () => {
  it.each([
    ["the sender of a message broadcast", { userId: SENDER, isAdmin: false }, "issue", true],
    ["another teammate on a message broadcast", { userId: "user-2", isAdmin: false }, "issue", false],
    ["an admin on another member's message broadcast", { userId: "user-2", isAdmin: true }, "issue", true],
    ["the sender of a workflow run without admin", { userId: SENDER, isAdmin: false }, "workflow", false],
    ["another teammate on a workflow run", { userId: "user-2", isAdmin: false }, "workflow", false],
    ["an admin on a workflow run", { userId: "user-2", isAdmin: true }, "workflow", true],
  ] as const)("answers %s with %s", (_case, actor, kind, expected) => {
    expect(canRetryBroadcastSend(actor, { kind, sentBy: SENDER })).toBe(expected);
  });
});
