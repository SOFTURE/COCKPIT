import { describe, expect, it } from "vitest";
import { countFailures, findLogFailureCodes, parseFailureCodes } from "../../src/doctor/parse-failure-codes.ts";

describe("parseFailureCodes", () => {
  it("reads nothing from an empty message", () => {
    expect(parseFailureCodes("")).toEqual([]);
    expect(parseFailureCodes(" , ")).toEqual([]);
  });

  it("reads one code with its count", () => {
    expect(parseFailureCodes("roadmap.stale (2)")).toEqual([{ code: "roadmap.stale", count: 2 }]);
  });

  it("reads several codes in the order listed", () => {
    expect(parseFailureCodes("archive.unstamped (1), roadmap.stale (3), state.drift (1)")).toEqual([
      { code: "archive.unstamped", count: 1 },
      { code: "roadmap.stale", count: 3 },
      { code: "state.drift", count: 1 },
    ]);
  });

  it("counts a code without a count once and never counts zero", () => {
    expect(parseFailureCodes("state.missing, index.broken (0)")).toEqual([
      { code: "state.missing", count: 1 },
      { code: "index.broken", count: 1 },
    ]);
  });
});

describe("countFailures", () => {
  it("adds the counts up", () => {
    expect(countFailures([])).toBe(0);
    expect(countFailures([{ code: "a", count: 2 }, { code: "b", count: 1 }])).toBe(3);
  });
});

describe("findLogFailureCodes", () => {
  it("reads the codes from the doctor's plain line behind the log's timestamp", () => {
    const log = [
      "2026-12-02T07:00:00.1000000Z ##[group]Run npx softure-skills doctor",
      "2026-12-02T07:00:01.2000000Z ::error title=context-doctor failure codes::roadmap-left (9)",
      "2026-12-02T07:00:01.2100000Z context-doctor failure codes: roadmap-left (1), archive-unstamped (3)",
      "2026-12-02T07:00:01.3000000Z ##[error]Process completed with exit code 1.",
    ].join("\r\n");
    expect(findLogFailureCodes(log)).toEqual([
      { code: "roadmap-left", count: 1 },
      { code: "archive-unstamped", count: 3 },
    ]);
  });

  it("takes the last line when the doctor ran more than once in the job", () => {
    const log = "context-doctor failure codes: state.drift (2)\ncontext-doctor failure codes: roadmap.stale (1)\n";
    expect(findLogFailureCodes(log)).toEqual([{ code: "roadmap.stale", count: 1 }]);
  });

  it("finds nothing in a log without the line, or with only the annotation command", () => {
    expect(findLogFailureCodes("")).toBeNull();
    expect(findLogFailureCodes("2026-12-02T07:00:01Z ::error title=context-doctor failure codes::roadmap-left (1)")).toBeNull();
    expect(findLogFailureCodes("context-doctor failure codes: ")).toBeNull();
  });

  it("keeps a bounded number of bounded codes from a log that lists far more", () => {
    const codes = findLogFailureCodes(`context-doctor failure codes: ${"x".repeat(1000)},${"a (2),".repeat(1000)}`);
    expect(codes).toHaveLength(100);
    expect(codes?.[0]).toEqual({ code: "x".repeat(200), count: 1 });
    expect(codes?.[1]).toEqual({ code: "a", count: 2 });
  });
});
