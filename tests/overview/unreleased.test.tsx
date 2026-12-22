// RF-3: what waits for a release, as the row's note, its badge and its details say it, in both languages.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getMessages } from "../../messages/index.ts";
import type { ReleaseFreshness } from "../../src/adapters/deploy/freshness-state.ts";
import { countUnreleasedChanges, getUnreleasedView } from "../../src/adapters/deploy/unreleased-view.ts";
import { buildOverview, type OverviewRow as OverviewRowData } from "../../src/overview/build-overview.ts";
import { describeUnreleasedChanges } from "../../src/overview/describe-overview-row.ts";
import { buildOverviewDetails, getOverviewBadgeItems, OverviewRow } from "../../src/overview/overview-row.tsx";
import { splitCompactBadges } from "../../src/shell/compact-badges.tsx";
import { PL_NOTES } from "./pl/unreleased-notes.ts";
import { buildFreshness, freshnessRead, pulls, UI_BUMP, type FreshnessOptions } from "../support/release-freshness.ts";

const EN = getMessages("en");
const PL = getMessages("pl");
const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = new Date("2026-11-10T12:00:00Z");
const KEY = "example-org/alpha-app";
const FORMAT_TIME = () => "1 Nov 2026, 13:10";
const COPY = { copy: EN.overview, healthCopy: EN.health, wakeCopy: EN.wake, driftCopy: EN.drift, compactCopy: EN.compactBadges, deployCopy: EN.deploy, locale: "en" };

function readTextNodes(markup: string): string[] {
  return [...markup.matchAll(/>([^<]+)</g)].map((match) => match[1] ?? "");
}

function daysAgo(days: number): string {
  return new Date(NOW.getTime() - days * DAY_MS).toISOString();
}

function buildRow(freshness: ReleaseFreshness | null, version: string | null = "v1.4.0"): OverviewRowData {
  const [row] = buildOverview({
    projects: [{ key: KEY, fullName: KEY }],
    reads: [],
    facts: [],
    adapterReads: freshness === null ? [] : [freshnessRead(KEY, freshness)],
    unansweredByKey: new Map(),
    now: NOW,
  }).rows;
  if (row === undefined) throw new Error("buildRow: the overview has no row");
  return { ...row, release: version === null ? null : { version, date: "2026-11-01", source: "release" } };
}

function getNote(locale: "en" | "pl", options: FreshnessOptions): string | null {
  const freshness = buildFreshness(options);
  return describeUnreleasedChanges(getMessages(locale).overview, locale, { autoDeploy: freshness.autoDeploy, unreleased: getUnreleasedView(freshness, NOW) });
}

describe("the note about changes waiting for a release", () => {
  it.each([
    [1, 1, "1 change waits for a release for 1 day", PL_NOTES.one],
    [2, 7, "2 changes wait for a release for 7 days", PL_NOTES.few],
    [5, 7, "5 changes wait for a release for 7 days", PL_NOTES.many],
    [22, 22, "22 changes wait for a release for 22 days", PL_NOTES.twentyTwo],
  ])("says %i changes and %i days in the right plural form", (count, days, en, pl) => {
    const options = { pullRequests: pulls(count), publishedAt: daysAgo(days) };
    expect(getNote("en", options)).toBe(en);
    expect(getNote("pl", options)).toBe(pl);
  });

  it("counts whole days, so it says 7 days exactly when the release becomes due", () => {
    expect(getNote("en", { publishedAt: daysAgo(6.99) })).toBe("3 changes wait for a release for 6 days");
    expect(getNote("en", { publishedAt: daysAgo(0.5) })).toBe("3 changes wait for a release for less than a day");
    expect(getNote("pl", { publishedAt: daysAgo(0.5) })).toBe(PL_NOTES.lessThanDay);
  });

  it("leaves the age out when the release's time is missing, unreadable or ahead of the clock", () => {
    for (const publishedAt of [null, "yesterday", daysAgo(-1)]) {
      expect(getNote("en", { publishedAt })).toBe("3 changes wait for a release");
    }
  });

  it("adds the bumped packages to the pull requests, never the roadmap items", () => {
    expect(getNote("en", { pullRequests: pulls(2), packages: [UI_BUMP], publishedAt: daysAgo(2) })).toBe("3 changes wait for a release for 2 days");
    expect(getNote("en", { pullRequests: pulls(0), packages: [UI_BUMP], publishedAt: daysAgo(2) })).toBe("1 change waits for a release for 2 days");
  });

  it("says 'at least' when the forge listed only a part or the packages could not be read", () => {
    expect(getNote("en", { pullRequests: pulls(250, true), publishedAt: daysAgo(9) })).toBe("At least 250 changes wait for a release for 9 days");
    expect(getNote("pl", { pullRequests: pulls(5), packages: null, publishedAt: daysAgo(9) })).toBe(PL_NOTES.atLeast);
    expect(getNote("en", { pullRequests: pulls(1), packages: null, publishedAt: daysAgo(9) })).toBe("At least 1 change waits for a release for 9 days");
  });

  it("says nothing with no change, for unknown changes, for an auto-deployed project and without a release", () => {
    expect(getNote("en", { pullRequests: pulls(0) })).toBeNull();
    expect(getNote("en", { pullRequests: null, packages: [UI_BUMP] })).toBeNull();
    expect(getNote("en", { pullRequests: pulls(0), packages: null })).toBeNull();
    expect(getNote("en", { autoDeploy: true })).toBeNull();
    expect(describeUnreleasedChanges(EN.overview, "en", { autoDeploy: false, unreleased: null })).toBeNull();
    expect(describeUnreleasedChanges(EN.overview, "en", {})).toBeNull();
    expect(countUnreleasedChanges({ prs: 0, isLowerBound: false, packages: [] })).toEqual({ count: 0, isLowerBound: false });
  });

  it("stands once on the row, under the name", () => {
    const markup = renderToStaticMarkup(<OverviewRow row={buildRow(buildFreshness())} formatTime={FORMAT_TIME} {...COPY} />);
    expect(markup.match(/data-unreleased=""[^>]*>([^<]*)</)?.[1]).toBe("3 changes wait for a release for 9 days");
    expect(markup.match(/data-unreleased=""/g)).toHaveLength(1);
    expect(renderToStaticMarkup(<OverviewRow row={buildRow(null)} formatTime={FORMAT_TIME} {...COPY} />)).not.toContain('data-unreleased=""');
  });
});

describe("the release badge", () => {
  const getBadge = (row: OverviewRowData) => getOverviewBadgeItems(row, COPY).find((item) => item.key === "release");

  it("stands out in full only when a release is due", () => {
    const row = buildRow(buildFreshness());
    expect(getBadge(row)).toEqual({ key: "release", text: "To release", tone: "warning", attributes: { "data-release": "due" } });
    expect(splitCompactBadges(getOverviewBadgeItems(row, COPY)).shown.map((item) => item.key)).toContain("release");
    expect(getOverviewBadgeItems(row, { ...COPY, copy: PL.overview }).find((item) => item.key === "release")?.text).toBe(PL_NOTES.due);
  });

  it("keeps its look while the release is fresh, missing or unknown", () => {
    expect(getBadge(buildRow(buildFreshness({ publishedAt: daysAgo(2) })))).toMatchObject({ text: "Released", tone: "success", attributes: { "data-release": "released" } });
    expect(getBadge(buildRow(null))).toMatchObject({ text: "Released", tone: "success" });
    const never: ReleaseFreshness = { autoDeploy: false, lastDeploy: null, release: { kind: "none" } };
    expect(getBadge(buildRow(never, null))).toMatchObject({ text: "No release", tone: "warning", attributes: { "data-release": "none" } });
  });

  it("reads auto-deploy muted, with or without a release", () => {
    for (const version of ["v1.4.0", null]) {
      expect(getBadge(buildRow(buildFreshness({ autoDeploy: true }), version))).toMatchObject({ text: "Auto-deploy", tone: "muted", attributes: { "data-release": "auto-deploy" } });
    }
  });
});

describe("the release details", () => {
  const RELEASE_KEYS = ["last-deploy", "unreleased", "unreleased-packages", "release-due"];
  const getDetails = (row: OverviewRowData) =>
    buildOverviewDetails(row, COPY, FORMAT_TIME)
      .filter((detail) => RELEASE_KEYS.includes(detail.key))
      .map(({ key, value, tone }) => [key, typeof value === "string" ? value : readTextNodes(renderToStaticMarkup(value)).join("|"), tone]);

  it("stand right after the release", () => {
    const keys = buildOverviewDetails(buildRow(buildFreshness()), COPY, FORMAT_TIME).map((detail) => detail.key);
    expect(keys.slice(keys.indexOf("release"), keys.indexOf("doctor"))).toEqual(["release", ...RELEASE_KEYS]);
  });

  it("name the deploy, the counts, each package on its line and the reasons", () => {
    const packages = [UI_BUMP, { name: "@softure-ai/jobs", released: null, current: "0.1.15" }, { name: "@softure-ai/mail", released: "0.2.0", current: null }];
    const freshness = buildFreshness({ pullRequests: { count: 250, isLowerBound: true, hasSecurityFix: true }, items: { count: 4, isLowerBound: true }, packages, lastDeploy: { result: "failed", at: "2026-11-01T12:10:00Z" } });
    expect(getDetails(buildRow(freshness))).toEqual([
      ["last-deploy", "1 Nov 2026, 13:10 · Deploy failed", "danger"],
      ["unreleased", "Pull requests: at least 250, roadmap items: at least 4", undefined],
      ["unreleased-packages", "@softure-ai/ui 0.4.0 → 0.5.0|@softure-ai/jobs 0.1.15 (new)|@softure-ai/mail 0.2.0 (removed)", undefined],
      ["release-due", "Security fixes wait, SOFTURE packages were bumped", "warning"],
    ]);
  });

  it("say why a release with ordinary changes is due, and nothing about it before", () => {
    expect(getDetails(buildRow(buildFreshness()))).toEqual([
      ["last-deploy", "1 Nov 2026, 13:10 · Deploy passed", "success"],
      ["unreleased", "Pull requests: 3, roadmap items: 2", undefined],
      ["unreleased-packages", "None", undefined],
      ["release-due", "The changes have waited long enough", "warning"],
    ]);
    expect(getDetails(buildRow(buildFreshness({ publishedAt: daysAgo(2) }))).map(([key]) => key)).not.toContain("release-due");
  });

  it("say unknown for every fact nobody could read", () => {
    expect(getDetails(buildRow(null))).toEqual([
      ["last-deploy", "Unknown", "muted"],
      ["unreleased", "Unknown", "muted"],
    ]);
    expect(getDetails(buildRow({ autoDeploy: false, lastDeploy: null, release: { kind: "unknown" } }))).toEqual([
      ["last-deploy", "None known", "muted"],
      ["unreleased", "Unknown", "muted"],
    ]);
    expect(getDetails(buildRow(buildFreshness({ pullRequests: null, items: null, packages: null, lastDeploy: { result: "passed", at: "soon" } })))).toEqual([
      ["last-deploy", "Deploy passed", "success"],
      ["unreleased", "Pull requests: unknown, roadmap items: unknown", undefined],
      ["unreleased-packages", "Unknown", "muted"],
    ]);
  });

  it("say that an auto-deployed project needs no release, and count nothing without one", () => {
    expect(getDetails(buildRow(buildFreshness({ autoDeploy: true }))).slice(1)).toEqual([["unreleased", "Every merge deploys by itself", undefined]]);
    expect(getDetails(buildRow({ autoDeploy: false, lastDeploy: null, release: { kind: "none" } }, null))).toEqual([["last-deploy", "None known", "muted"]]);
  });
});
