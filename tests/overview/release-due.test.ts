import { describe, expect, it } from "vitest";
import type { ReleaseFreshness, Unreleased } from "../../src/adapters/deploy/freshness-state.ts";
import { getReleaseDue } from "../../src/overview/release-due.ts";

const NOW = new Date("2026-11-10T12:00:00.000Z");
const DAY_MS = 24 * 60 * 60 * 1000;
const NOT_DUE = { releaseDue: false, releaseDueReasons: [] };
const DUE = { releaseDue: true, releaseDueReasons: [] };

const NO_CHANGES: Unreleased = { pullRequests: { count: 0, isLowerBound: false, hasSecurityFix: false }, items: { count: 0, isLowerBound: false }, packages: [] };
const ONE_PULL: Unreleased = { ...NO_CHANGES, pullRequests: { count: 1, isLowerBound: false, hasSecurityFix: false } };
const SECURITY_FIX: Unreleased = { ...NO_CHANGES, pullRequests: { count: 1, isLowerBound: false, hasSecurityFix: true } };
const BUMPED = [{ name: "@softure-ai/ui", released: "0.3.0", current: "0.4.0" }];

/** A project whose last release was published `ageMs` before now. */
function released(unreleased: Unreleased, ageMs: number = 8 * DAY_MS, overrides: Partial<ReleaseFreshness> = {}): ReleaseFreshness {
  const publishedAt = new Date(NOW.getTime() - ageMs).toISOString();
  return { autoDeploy: false, lastDeploy: null, release: { kind: "published", tag: "v1.4.0", publishedAt, unreleased }, ...overrides };
}

describe("getReleaseDue: the age of the release", () => {
  it("is not due one millisecond under 7 days, due at exactly 7 days and after 8", () => {
    expect(getReleaseDue(released(ONE_PULL, 7 * DAY_MS - 1), NOW)).toEqual(NOT_DUE);
    expect(getReleaseDue(released(ONE_PULL, 7 * DAY_MS), NOW)).toEqual(DUE);
    expect(getReleaseDue(released(ONE_PULL, 8 * DAY_MS), NOW)).toEqual(DUE);
  });

  it("takes another threshold, with the same boundary", () => {
    expect(getReleaseDue(released(ONE_PULL, 14 * DAY_MS - 1), NOW, 14)).toEqual(NOT_DUE);
    expect(getReleaseDue(released(ONE_PULL, 14 * DAY_MS), NOW, 14)).toEqual(DUE);
    expect(getReleaseDue(released(ONE_PULL, DAY_MS), NOW, 1)).toEqual(DUE);
  });

  it("is not due for a release published after now", () => {
    expect(getReleaseDue(released(ONE_PULL, -DAY_MS), NOW)).toEqual(NOT_DUE);
  });
});

describe("getReleaseDue: the unreleased changes", () => {
  it("is not due without changes, which is also what automation alone counts as", () => {
    expect(getReleaseDue(released(NO_CHANGES), NOW)).toEqual(NOT_DUE);
  });

  it("is not due for roadmap items without a pull request", () => {
    expect(getReleaseDue(released({ ...NO_CHANGES, items: { count: 3, isLowerBound: false } }), NOW)).toEqual(NOT_DUE);
  });

  it("is due for one pull request, and for a count that is only a lower bound", () => {
    expect(getReleaseDue(released(ONE_PULL), NOW)).toEqual(DUE);
    expect(getReleaseDue(released({ ...NO_CHANGES, pullRequests: { count: 40, isLowerBound: true, hasSecurityFix: false } }), NOW)).toEqual(DUE);
  });

  it("is due for bumped packages alone", () => {
    expect(getReleaseDue(released({ ...NO_CHANGES, packages: BUMPED }), NOW)).toEqual({ releaseDue: true, releaseDueReasons: ["softure_packages"] });
  });

  it("is due for known pull requests when the packages or the items could not be read", () => {
    expect(getReleaseDue(released({ ...ONE_PULL, packages: null, items: null }), NOW)).toEqual(DUE);
  });
});

describe("getReleaseDue: the projects it never flags", () => {
  it("leaves out a project that deploys itself on merge", () => {
    expect(getReleaseDue(released({ ...SECURITY_FIX, packages: BUMPED }, 30 * DAY_MS, { autoDeploy: true }), NOW)).toEqual(NOT_DUE);
  });

  it("leaves out a project without a release, one whose release is unknown and one never read", () => {
    expect(getReleaseDue(released(ONE_PULL, 0, { release: { kind: "none" } }), NOW)).toEqual(NOT_DUE);
    expect(getReleaseDue(released(ONE_PULL, 0, { release: { kind: "unknown" } }), NOW)).toEqual(NOT_DUE);
    expect(getReleaseDue(null, NOW)).toEqual(NOT_DUE);
  });

  it("leaves out an unknown comparison, even with bumped packages", () => {
    expect(getReleaseDue(released({ pullRequests: null, items: null, packages: null }), NOW)).toEqual(NOT_DUE);
    expect(getReleaseDue(released({ pullRequests: null, items: null, packages: BUMPED }), NOW)).toEqual(NOT_DUE);
  });

  it("leaves out a release without a readable publication time", () => {
    for (const publishedAt of [null, "yesterday"]) {
      expect(getReleaseDue(released(ONE_PULL, 0, { release: { kind: "published", tag: "v1.4.0", publishedAt, unreleased: ONE_PULL } }), NOW)).toEqual(NOT_DUE);
    }
  });
});

describe("getReleaseDue: the reasons", () => {
  it("names a security fix, and both reasons in their fixed order", () => {
    expect(getReleaseDue(released(SECURITY_FIX), NOW)).toEqual({ releaseDue: true, releaseDueReasons: ["security_fixes"] });
    expect(getReleaseDue(released({ ...SECURITY_FIX, packages: BUMPED }), NOW)).toEqual({ releaseDue: true, releaseDueReasons: ["security_fixes", "softure_packages"] });
  });

  it("has none before the threshold, even with a security fix and bumped packages", () => {
    expect(getReleaseDue(released({ ...SECURITY_FIX, packages: BUMPED }, 7 * DAY_MS - 1), NOW)).toEqual(NOT_DUE);
  });
});
