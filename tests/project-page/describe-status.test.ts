import { describe, expect, it } from "vitest";
import { getMessages } from "../../messages/index.ts";
import { describeStatus } from "../../src/project-page/project-page-sections.tsx";

describe("describeStatus", () => {
  const copy = getMessages("en").roadmapView;

  it("names a known keyword and writes out an unknown one", () => {
    expect(describeStatus(copy, "ready_to_merge")).toBe("Ready to merge");
    expect(describeStatus(copy, "on_hold")).toBe("on hold");
  });

  it("reads a keyword that names an object property as unknown text", () => {
    expect(describeStatus(copy, "constructor")).toBe("constructor");
    expect(typeof describeStatus(copy, "__proto__")).toBe("string");
  });
});
