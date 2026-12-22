import { describe, expect, it } from "vitest";
import { buildOverview } from "../../src/overview/build-overview.ts";
import { buildOverviewTabs } from "../../src/overview/overview-tabs.ts";
import { buildFreshness, freshnessRead } from "../support/release-freshness.ts";

const NOW = new Date("2026-11-30T12:00:00Z");
/** Publication times: two due releases (gamma waits longest), a fresh one, and a project never read. */
const PUBLISHED = { "example-org/alpha": "2026-11-20T12:00:00Z", "example-org/beta": "2026-11-29T12:00:00Z", "example-org/gamma": "2026-11-02T12:00:00Z", "example-org/delta": null } as const;

const rows = buildOverview({
  projects: Object.keys(PUBLISHED).map((key) => ({ key, fullName: key })),
  reads: [],
  facts: [],
  adapterReads: Object.entries(PUBLISHED).flatMap(([key, publishedAt]) => (publishedAt === null ? [] : [freshnessRead(key, buildFreshness({ publishedAt }))])),
  unansweredByKey: new Map(),
  now: NOW,
}).rows;

describe("the Projects page's tabs", () => {
  it("count every project and the ones whose release is due, whichever is shown", () => {
    for (const requested of [undefined, "release"]) {
      expect(buildOverviewTabs(rows, requested).tabs).toEqual([
        { key: "all", href: "/projects", count: 4 },
        { key: "release", href: "/projects?view=release", count: 2 },
      ]);
    }
  });

  it("list the due projects under To release, the longest-waiting first", () => {
    const shown = buildOverviewTabs(rows, "release");
    expect(shown.current).toBe("release");
    expect(shown.rows.map((row) => row.fullName)).toEqual(["example-org/gamma", "example-org/alpha"]);
  });

  it("show every project in the overview's order for no view and an unknown one", () => {
    for (const requested of [undefined, "", "soon"]) {
      expect(buildOverviewTabs(rows, requested)).toMatchObject({ current: "all", rows });
    }
  });

  it("list nothing under To release when no release is due", () => {
    const fresh = rows.filter((row) => !row.releaseDue);
    expect(buildOverviewTabs(fresh, "release")).toMatchObject({ rows: [], tabs: [{ count: 2 }, { count: 0 }] });
  });
});
