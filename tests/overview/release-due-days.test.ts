import { describe, expect, it } from "vitest";
import { getReleaseDueDays } from "../../src/overview/release-due-days.ts";

describe("getReleaseDueDays", () => {
  it("reads 7 days when the variable is missing or empty", () => {
    expect(getReleaseDueDays(undefined)).toBe(7);
    expect(getReleaseDueDays("")).toBe(7);
    expect(getReleaseDueDays("  ")).toBe(7);
  });

  it("reads a custom value and the bounds 1 and 365", () => {
    expect(getReleaseDueDays("14")).toBe(14);
    expect(getReleaseDueDays("1")).toBe(1);
    expect(getReleaseDueDays("365")).toBe(365);
  });

  it("refuses zero, a negative value, a fraction, a value over the bound and any word", () => {
    for (const value of ["0", "-7", "7.5", "366", "week", "7d"]) {
      expect(() => getReleaseDueDays(value)).toThrow("RELEASE_DUE_DAYS must be a whole number from 1 to 365");
    }
  });
});
