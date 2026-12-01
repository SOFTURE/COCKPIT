import { describe, expect, it } from "vitest";
import { getBroadcastListPath, getBroadcastPath } from "../../src/broadcast/broadcast-path.ts";

const ID = "2f1c7a52-9a3e-4a8e-9c1d-1f0b7d1e6a11";

describe("the page of a broadcast", () => {
  it("shows a message on Broadcast and a workflow run on Actions", () => {
    expect(getBroadcastPath("issue", ID)).toBe(`/broadcast/${ID}`);
    expect(getBroadcastPath("workflow", ID)).toBe(`/actions/${ID}`);
  });

  it("lists each kind on its own page", () => {
    expect(getBroadcastListPath("issue")).toBe("/broadcast");
    expect(getBroadcastListPath("workflow")).toBe("/actions");
  });

  it("escapes an id that is not a plain uuid", () => {
    expect(getBroadcastPath("issue", "a/b")).toBe("/broadcast/a%2Fb");
  });
});
