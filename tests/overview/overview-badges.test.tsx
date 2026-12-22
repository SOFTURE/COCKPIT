// The overview row's short badges and its details table (the owner's word, 2026-12-01): one or two words per badge,
// the colour telling done from waiting or missing, and the full wording with the links once the row is open.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getMessages } from "../../messages/index.ts";
import type { OverviewRow as OverviewRowData, OverviewRun } from "../../src/overview/build-overview.ts";
import { getReleaseBadge, getRoadmapBadge, getRunBadge, getRunBadgeTone, getWaitingBadge } from "../../src/overview/describe-overview-badges.ts";
import { describeAwaitingRelease } from "../../src/overview/describe-overview-row.ts";
import { buildOverviewDetails, getOverviewBadgeItems, OverviewRow } from "../../src/overview/overview-row.tsx";
import { CompactBadges, splitCompactBadges } from "../../src/shell/compact-badges.tsx";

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
    numbers: { activeRoadmap: { slug: "alpha-v1", title: "Alpha v1", done: 1, total: 3 }, queued: 2, openChanges: 1, waiting: 3, unanswered: 2, awaitingRelease: null },
    release: { version: "v1.4.0", date: "2026-11-03", source: "release" },
    ci: PASSED,
    qualityReview: { kind: "none" },
    doctor: { kind: "ok", url: "https://forge.example.test/runs/2" },
    health: { kind: "none" },
    logErrors: { kind: "none" },
    wake: "on_its_own",
    drift: [],
    deployedAt: null,
    releaseDue: false,
    releaseDueReasons: [],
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
    const numbers = { activeRoadmap: null, queued: 0, openChanges: 0, waiting: 2, unanswered: 1, awaitingRelease: null };
    expect(getWaitingBadge(COPY, numbers)).toEqual({ text: "Waiting 2", tone: "warning" });
    expect(getWaitingBadge(COPY, { ...numbers, waiting: 0, unanswered: 0, awaitingRelease: null })).toEqual({ text: "Waiting 0", tone: "muted" });
  });

  it("says on the row and in its table how much work waits for a release, and nothing when none does", () => {
    const awaiting = { items: ["AL-1", "AL-2"], since: "2026-11-01", ageDays: 9 };
    const numbers = { activeRoadmap: null, queued: 0, openChanges: 0, waiting: 0, unanswered: 0, awaitingRelease: awaiting };
    const all = { copy: COPY, healthCopy: EN.health, wakeCopy: EN.wake, driftCopy: EN.drift, compactCopy: EN.compactBadges };
    const render = (row: OverviewRowData) => renderToStaticMarkup(<OverviewRow row={row} formatTime={FORMAT_TIME} {...all} />);
    expect(render(buildRow({ numbers }))).toMatch(/data-awaiting-release="">2 changes wait for a release for 9 days</);
    expect(render(buildRow())).not.toContain("data-awaiting-release");
    expect(buildOverviewDetails(buildRow({ numbers }), all, FORMAT_TIME).find((detail) => detail.key === "awaiting-release")?.value).toBe("2 changes wait for a release for 9 days · AL-1, AL-2");
    expect(describeAwaitingRelease(COPY, awaiting)).toBe("2 changes wait for a release for 9 days");
    expect(describeAwaitingRelease(COPY, { ...awaiting, items: ["AL-1"], ageDays: 1 })).toBe("1 change waits for a release for 1 day");
    expect(describeAwaitingRelease(COPY, { ...awaiting, ageDays: 0 })).toBe("2 changes wait for a release since today");
    expect(describeAwaitingRelease(PL.overview, { ...awaiting, ageDays: null })).toBe(PL.overview.awaitingReleaseMany.replace("{count}", "2"));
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

const all = { copy: COPY, healthCopy: EN.health, wakeCopy: EN.wake, driftCopy: EN.drift, compactCopy: EN.compactBadges };

describe("the details table", () => {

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
    expect(markup).toMatch(/<a [^>]*href="https:\/\/forge\.example\.test\/pull\/12"[^>]*>from PR #12<span/);
    expect(markup).toMatch(/<a [^>]*href="https:\/\/forge\.example\.test\/runs\/2"[^>]*>Doctor OK<span/);
  });

  it("gives every state its badge's tone: done green, failed red, waiting or missing orange; counts and times none", () => {
    const tones = (row: OverviewRowData) => Object.fromEntries(buildOverviewDetails(row, all, FORMAT_TIME).map((detail) => [detail.key, detail.tone]));
    expect(tones(buildRow())).toEqual({
      roadmap: "default",
      queued: undefined,
      "open-changes": undefined,
      waiting: "warning",
      release: "success",
      doctor: "success",
      health: undefined,
      wake: "success",
      ci: "success",
      "quality-review": "warning",
      read: undefined,
    });
    const failing = tones(
      buildRow({ ci: FROM_PULL, release: null, doctor: { kind: "failing", url: "https://forge.example.test/runs/3", codes: null }, health: { kind: "unhealthy", firing: ["Down"] }, wake: "failing" }),
    );
    expect(failing).toMatchObject({ ci: "danger", release: "warning", doctor: "danger", health: "danger", wake: "warning" });
  });

  it("draws a toned value in its tone's text colour", () => {
    const markup = renderToStaticMarkup(<OverviewRow row={buildRow({ ci: FROM_PULL })} formatTime={FORMAT_TIME} {...all} />);
    const table = markup.slice(markup.indexOf('data-slot="detail-table"'));
    expect(table).toMatch(/<span class="text-green" data-tone="success">Release v1\.4\.0 \(2026-11-03\)<\/span>/);
    expect(table).toMatch(/<span class="text-red" data-tone="danger"><span><a [^>]*class="[^"]*text-inherit[^"]*" href="https:\/\/forge\.example\.test\/runs\/1"/);
    expect(table).toMatch(/<span class="text-orange" data-tone="warning">3 \(unanswered: 2\)<\/span>/);
    expect(table).toMatch(/>2<\/td>/);
  });

  it("says no state was read for a project without numbers", () => {
    const details = buildOverviewDetails(buildRow({ numbers: null }), all, FORMAT_TIME);
    expect(details.find((row) => row.key === "roadmap")?.value).toBe("No state read yet");
    expect(details.find((row) => row.key === "queued")?.value).toBeNull();
  });
});

describe("the overview row", () => {
  it("is the shared folding row: name and eye link to the project, short badges, the status on the right", () => {
    const markup = renderToStaticMarkup(<OverviewRow row={buildRow()} formatTime={FORMAT_TIME} copy={COPY} healthCopy={EN.health} wakeCopy={EN.wake} driftCopy={EN.drift} compactCopy={EN.compactBadges} />);
    expect(markup).toMatch(/^<li data-slot="list-item"[^>]*data-project="example-org\/alpha-app"/);
    expect(markup).toMatch(/<a [^>]*data-name-link=""[^>]*href="\/projects\/example-org\/alpha-app"[^>]*>example-org\/alpha-app<\/a>/);
    expect(markup).toMatch(/<a aria-label="Open example-org\/alpha-app"[^>]*data-open-link=""[^>]*href="\/projects\/example-org\/alpha-app"/);
    expect(markup).toContain('data-slot="fold-row-status"');
    expect(markup).toContain("Waiting for you");
    expect(markup).toContain('aria-label="Details of example-org/alpha-app"');
    // The name and the badges share one wrapping line, the name first.
    const line = markup.slice(markup.indexOf("data-row-line"), markup.indexOf("data-slot=\"fold-row-actions\""));
    expect(line.indexOf("data-name-link")).toBeGreaterThan(0);
    expect(line.indexOf("data-row-badges")).toBeGreaterThan(line.indexOf("data-name-link"));
    const badges = markup.slice(markup.indexOf("data-row-badges"), markup.indexOf("data-slot=\"fold-row-actions\""));
    for (const word of ["Roadmap active", "Waiting 3", "Released", "Doctor OK", "Wakes on its own", "CI passed", "Quality review: none"]) {
      expect(badges).toContain(word);
    }
    expect(badges).not.toContain("Alpha v1");
    expect(badges).not.toContain("v1.4.0");
    expect(badges).not.toContain("08:30");
  });

  it("shows only what needs attention in full and folds the rest into one OK badge (the owner's word, 2026-12-06)", () => {
    const items = getOverviewBadgeItems(buildRow(), all);
    expect(items.map((item) => item.key)).toEqual(["roadmap", "waiting", "release", "doctor", "wake", "ci", "quality-review"]);
    const markup = renderToStaticMarkup(<CompactBadges items={items} copy={EN.compactBadges} />);
    const visible = [...markup.matchAll(/data-slot="result-badge"/g)];
    expect(visible).toHaveLength(3);
    expect(markup).toMatch(/data-waiting="unanswered"[^>]*>.*Waiting 3/);
    expect(markup).toContain('data-badge-summary="5"');
    expect(markup).toContain('title="Roadmap active, Released, Doctor OK, Wakes on its own, CI passed"');
    expect(markup).toContain("OK: 5");
  });

  it("keeps a failing doctor and a failed CI as their own badges", () => {
    const row = buildRow({ doctor: { kind: "failing", url: "https://forge.example.test/runs/2", codes: [{ code: "roadmap.stale", count: 2 }] }, ci: { ...PASSED, result: "failed" } });
    const { shown } = splitCompactBadges(getOverviewBadgeItems(row, all));
    expect(shown.map((item) => item.key)).toEqual(["waiting", "doctor", "ci", "quality-review"]);
    expect(shown.find((item) => item.key === "doctor")).toMatchObject({ tone: "danger", title: "roadmap.stale ×2", attributes: { "data-doctor": "failing" } });
  });

  it("reads a project without a state as one muted badge", () => {
    const items = getOverviewBadgeItems(buildRow({ numbers: null }), all);
    expect(items[0]).toEqual({ key: "state", tone: "muted", text: "No state read yet", attributes: { "data-state": "none" } });
  });
});
