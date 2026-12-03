import { describe, expect, it } from "vitest";
import { getScanIntervalMinutes, getScanScheduleEvery } from "../../src/scan/scan-interval.ts";

describe("getScanIntervalMinutes", () => {
  it("reads 30 minutes when the variable is missing or empty", () => {
    expect(getScanIntervalMinutes(undefined)).toBe(30);
    expect(getScanIntervalMinutes("  ")).toBe(30);
  });

  it("reads the bounds 15 and 60", () => {
    expect(getScanIntervalMinutes("15")).toBe(15);
    expect(getScanIntervalMinutes("60")).toBe(60);
  });

  it("reads off as no scheduled scan", () => {
    expect(getScanIntervalMinutes("off")).toBeNull();
  });

  it("refuses a value outside the bounds, a fraction and any other word", () => {
    for (const value of ["14", "61", "20.5", "never"]) {
      expect(() => getScanIntervalMinutes(value)).toThrow("SCAN_INTERVAL_MINUTES must be a whole number from 15 to 60, or off");
    }
  });

  it("gives the job schedule the period in minutes, and the weekly period when off", () => {
    expect(getScanScheduleEvery(undefined)).toBe("30m");
    expect(getScanScheduleEvery("45")).toBe("45m");
    expect(getScanScheduleEvery("off")).toBe("7d");
  });
});
