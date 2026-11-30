import { describe, expect, it } from "vitest";
import { createStampDateFormatter, createWeekdayTimeFormatter, formatRelativeTime } from "../../src/projects/format-time.ts";

const NOW = new Date("2026-11-27T07:00:00Z");

describe("the planned time with its weekday", () => {
  it("names the weekday, the day and the time in the app's time zone", () => {
    expect(createWeekdayTimeFormatter("en", "Europe/Warsaw")(new Date("2026-11-30T07:00:00Z"))).toBe("Mon, Nov 30, 8:00 AM");
    expect(createWeekdayTimeFormatter("pl", "Europe/Warsaw")(new Date("2026-11-30T07:00:00Z"))).toBe("pon., 30 lis, 8:00");
  });
});

describe("a project's timestamp as a date", () => {
  it("dates it in the app's time zone and locale, where late evening UTC is already the next day", () => {
    expect(createStampDateFormatter("en", "Europe/Warsaw")("2026-11-30T23:30:00Z")).toBe("Dec 1, 2026");
    expect(createStampDateFormatter("pl", "Europe/Warsaw")("2026-11-30T10:00:00Z")).toBe("30 lis 2026");
  });

  it("shows a bare day as that day, also in a time zone behind UTC", () => {
    expect(createStampDateFormatter("en", "America/New_York")("2026-11-30")).toBe("Nov 30, 2026");
  });

  it("shows text that is no timestamp as it came, cut to ten characters", () => {
    expect(createStampDateFormatter("en", "Europe/Warsaw")("sometime in late November")).toBe("sometime i");
  });
});

describe("the relative time", () => {
  it("counts whole days from a day away", () => {
    expect(formatRelativeTime("en", new Date("2026-11-30T07:00:00Z"), NOW)).toBe("in 3 days");
    expect(formatRelativeTime("en", new Date("2026-11-28T07:00:00Z"), NOW)).toBe("tomorrow");
    expect(formatRelativeTime("pl", new Date("2026-11-30T07:00:00Z"), NOW)).toBe("za 3 dni");
  });

  it("counts hours under a day and minutes under an hour", () => {
    expect(formatRelativeTime("en", new Date("2026-11-27T12:00:00Z"), NOW)).toBe("in 5 hours");
    expect(formatRelativeTime("en", new Date("2026-11-27T07:25:00Z"), NOW)).toBe("in 25 minutes");
  });

  it("reads a time just passed as moments ago", () => {
    expect(formatRelativeTime("en", new Date("2026-11-27T06:58:00Z"), NOW)).toBe("2 minutes ago");
  });
});
