import { describe, expect, it } from "vitest";
import { getScanIntervalMinutes, getScanSchedule, getScheduleIntervalMinutes } from "../../src/scan/scan-interval.ts";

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

  it("gives the job schedule the period in minutes, and a schedule that runs only on Scan now when off", () => {
    expect(getScanSchedule(undefined)).toEqual({ every: "30m" });
    expect(getScanSchedule("45")).toEqual({ every: "45m" });
    expect(getScanSchedule("off")).toEqual({ manual: true });
  });
});

describe("getScheduleIntervalMinutes", () => {
  it("reads the schedule's period in whole minutes", () => {
    expect(getScheduleIntervalMinutes({ everySeconds: 1_800 })).toBe(30);
    expect(getScheduleIntervalMinutes({ everySeconds: 2_700 })).toBe(45);
  });

  it("has no interval without a schedule or for one that runs only on demand", () => {
    expect(getScheduleIntervalMinutes(null)).toBeNull();
    expect(getScheduleIntervalMinutes({ everySeconds: null })).toBeNull();
  });
});
