// The overview row's short badges and its details table (the owner's word, 2026-12-01): one or two words per badge,
// the colour telling done from waiting or missing, and the full wording with the links once the row is open.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getMessages } from "../../messages/index.ts";
import type { OverviewRow as OverviewRowData, OverviewRun } from "../../src/overview/build-overview.ts";
import { getReleaseBadge, getRoadmapBadge, getRunBadge, getRunBadgeTone, getWaitingBadge } from "../../src/overview/describe-overview-badges.ts";
import { buildOverviewDetails, OverviewRow } from "../../src/overview/overview-row.tsx";

const EN = getMessages("en");
const PL = getMessages("pl");
const COPY = EN.overview;
const FORMAT_TIME = () => "1 Dec 2026, 08:30";

const PASSED: OverviewRun = { kind: "run", result: "passed", url: "https://forge.example.test/runs/1", at: "2026-12-01T07:30:00Z", pullRequest: null };
const FROM_PULL: OverviewRun = { ...PASSED, result: "failed", pullRequest: { number: 12, url: "https://forge.example.test/pull/12" } };

function buildRow(overrides: Partial<OverviewRowData> = {}): OverviewRowData {
  return {
    key: "example-org/alpha-app",
    fullName: "example-org/alpha-app",
    groupId: null,
    status: "waiting",
    brokenReasons: [],
    readStatus: "ok",
    readAt: new Date("2026-12-01T07:30:00Z"),
    numbers: { activeRoadmap: { slug: "alpha-v1", title: "Alpha v1", done: 1, total: 3 }, queued: 2, openChanges: 1, waiting: 3, unanswered: 2 },
    release: { version: "v1.4.0", date: "2026-11-03", source: "release" },
    ci: PASSED,
    qualityReview: { kind: "none" },
    doctor: { kind: "ok", url: "https://forge.example.test/runs/2" },
    health: { kind: "none" },
    wake: "on_its_own",
    drift: [],
    ...overrides,
  };
}

describe("the short badges", () => {
  it("says only whether a roadmap is active", () => {
    expect(getRoadmapBadge(COPY, { slug: "alpha-v1", title: "Alpha v1", done: 1, total: 3 })).toEqual({ text: "Roadmap active", tone: "default" });
    expect(getRoadmapBadge(COPY, null)).toEqual({ text: "No active roadmap", tone: "muted" });
    expect(getRoadmapBadge(PL.overview, null).text).toBe("Brak aktywnej roadmapy");
    expect(getRoadmapBadge(PL.overview, { slug: null, title: null, done: 0, total: 0 }).text).toBe("Roadmapa aktywna");
  });

  it("reads a release green and its absence orange, without the version", () => {
    expect(getReleaseBadge(COPY, { version: "v1.4.0", date: "2026-11-03", source: "release" })).toEqual({ text: "Released", tone: "success" });
    expect(getReleaseBadge(COPY, null)).toEqual({ text: "No release", tone: "warning" });
    expect(getReleaseBadge(PL.overview, null).text).toBe("Brak wydania");
  });

  it("reads waiting orange only while an entry is unanswered", () => {
    const numbers = { activeRoadmap: null, queued: 0, openChanges: 0, waiting: 2, unanswered: 1 };
    expect(getWaitingBadge(COPY, numbers)).toEqual({ text: "Waiting 2", tone: "warning" });
    expect(getWaitingBadge(COPY, { ...numbers, waiting: 0, unanswered: 0 })).toEqual({ text: "Waiting 0", tone: "muted" });
  });

  it("gives a run its label and result only, with no time or pull request", () => {
    expect(getRunBadge(COPY, "CI", PASSED)).toEqual({ text: "CI passed", tone: "success" });
    expect(getRunBadge(COPY, "CI", FROM_PULL)).toEqual({ text: "CI failed", tone: "danger" });
    expect(getRunBadge(COPY, "Quality review", { ...PASSED, result: "running" })).toEqual({ text: "Quality review running", tone: "muted" });
    expect(getRunBadge(PL.overview, PL.overview.qualityReview, PASSED).text).toBe(`${PL.overview.qualityReview} ${PL.overview.runResults.passed}`);
  });

  it("reads a run that never happened orange (missing) and an unread one grey", () => {
    expect(getRunBadge(COPY, "Quality review", { kind: "none" })).toEqual({ text: "Quality review: none", tone: "warning" });
    expect(getRunBadgeTone({ kind: "not_read" })).toBe("muted");
    expect(getRunBadgeTone({ kind: "not_readable" })).toBe("muted");
  });
});

describe("the details table", () => {
  const all = { copy: COPY, healthCopy: EN.health, wakeCopy: EN.wake, driftCopy: EN.drift };

  it("carries the full wording the badges leave out", () => {
    const details = buildOverviewDetails(buildRow(), all, FORMAT_TIME);
    const byKey = new Map(details.map((row) => [row.key, row]));
    expect(details.map((row) => row.key)).toEqual(["roadmap", "queued", "open-changes", "waiting", "release", "doctor", "health", "wake", "ci", "quality-review", "read"]);
    expect(byKey.get("roadmap")?.value).toBe("alpha-v1 1/3 · Alpha v1");
    expect(byKey.get("queued")?.value).toBe("2");
    expect(byKey.get("open-changes")?.value).toBe("1");
    expect(byKey.get("waiting")?.value).toBe("3 (unanswered: 2)");
    expect(byKey.get("release")?.value).toBe("Release v1.4.0 (2026-11-03)");
    expect(byKey.get("health")?.value).toBeNull();
    expect(byKey.get("wake")?.value).toBe(`Wakes on its own · ${EN.wake.hints.on_its_own}`);
    expect(byKey.get("read")?.value).toBe("1 Dec 2026, 08:30");
  });

  it("links the runs, the pull request they come from and the doctor's run", () => {
    const markup = renderToStaticMarkup(<OverviewRow row={buildRow({ ci: FROM_PULL })} formatTime={FORMAT_TIME} {...all} />);
    expect(markup).toContain('href="https://forge.example.test/runs/1"');
    expect(markup).toMatch(/<a href="https:\/\/forge\.example\.test\/pull\/12"[^>]*>from PR #12<\/a>/);
    expect(markup).toMatch(/<a href="https:\/\/forge\.example\.test\/runs\/2"[^>]*>Doctor OK<\/a>/);
  });

  it("says no state was read for a project without numbers", () => {
    const details = buildOverviewDetails(buildRow({ numbers: null }), all, FORMAT_TIME);
    expect(details.find((row) => row.key === "roadmap")?.value).toBe("No state read yet");
    expect(details.find((row) => row.key === "queued")?.value).toBeNull();
  });
});

describe("the overview row", () => {
  it("is the shared folding row: name and eye link to the project, short badges, the status on the right", () => {
    const markup = renderToStaticMarkup(<OverviewRow row={buildRow()} formatTime={FORMAT_TIME} copy={COPY} healthCopy={EN.health} wakeCopy={EN.wake} driftCopy={EN.drift} />);
    expect(markup).toMatch(/^<li data-slot="list-item"[^>]*data-project="example-org\/alpha-app"/);
    expect(markup).toMatch(/<a [^>]*data-name-link=""[^>]*href="\/projects\/example-org\/alpha-app"[^>]*>example-org\/alpha-app<\/a>/);
    expect(markup).toMatch(/<a aria-label="Open example-org\/alpha-app"[^>]*data-open-link=""[^>]*href="\/projects\/example-org\/alpha-app"/);
    expect(markup).toContain('data-slot="fold-row-status"');
    expect(markup).toContain("Waiting for you");
    expect(markup).toContain('aria-label="Details of example-org/alpha-app"');
    const badges = markup.slice(markup.indexOf("data-row-badges"), markup.indexOf("data-slot=\"fold-row-actions\""));
    for (const word of ["Roadmap active", "Waiting 3", "Released", "Doctor OK", "Wakes on its own", "CI passed", "Quality review: none"]) {
      expect(badges).toContain(word);
    }
    expect(badges).not.toContain("Alpha v1");
    expect(badges).not.toContain("v1.4.0");
    expect(badges).not.toContain("08:30");
  });
});
