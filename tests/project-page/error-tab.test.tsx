// RP-1: a broken project's Error tab names every reason the overview gives it, with its evidence and links.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { StoredAdapterRead } from "../../modules/adapters/reads.ts";
import type { StoredForgeFacts } from "../../modules/overview/facts.ts";
import type { ProjectRead } from "../../modules/projects/reads.ts";
import { getMessages } from "../../messages/index.ts";
import { buildOverview, type OverviewRow } from "../../src/overview/build-overview.ts";
import { buildErrorReasons, type ErrorReason } from "../../src/project-page/error-reasons.ts";
import { ErrorTab } from "../../src/project-page/error-tab.tsx";
import type { ProjectPageFailure } from "../../src/project-page/build-project-page.ts";
import { createTimeFormatter } from "../../src/projects/format-time.ts";
import { BROKEN_REASONS } from "../../src/status/project-status.ts";
import { createStateFixture } from "../support/state-fixture.ts";

const NOW = new Date("2026-11-10T12:00:00Z");
const READ_AT = new Date("2026-11-10T11:30:00Z");
const LAST_GOOD_AT = new Date("2026-11-09T08:00:00Z");
const KEY = "example-org/broken-app";
const RUN_URL = "https://forge.example.test/runs/7";
const PULL_URL = "https://forge.example.test/example-org/broken-app/pull/12";
const DOCTOR_URL = "https://forge.example.test/runs/8/job/81";
const PRODUCTION = `/projects/${KEY}?tab=production`;
const STATE = createStateFixture({ project: "broken-app", owner_queue: [] });
const en = getMessages("en");
const COPY = { projectPage: en.projectPage, overview: en.overview, scan: en.scan };
const formatTime = createTimeFormatter("en", "Europe/Warsaw");

function read(status: ProjectRead["status"]): ProjectRead {
  return { key: KEY, status, issuesStatus: "ok", state: status === "ok" ? STATE : null, issues: [], readAt: READ_AT, lastGoodAt: LAST_GOOD_AT, failureDetail: null };
}

function facts(overrides: Partial<StoredForgeFacts> = {}): StoredForgeFacts {
  return { key: KEY, release: null, releaseStatus: "ok", ciRun: null, qualityReviewRun: null, runsStatus: "ok", doctor: { kind: "ok", url: null }, doctorStatus: "ok", readAt: READ_AT, ...overrides };
}

const UNHEALTHY: StoredAdapterRead = { key: KEY, adapter: "observability", status: "value", value: { kind: "unhealthy", firing: ["Silent", "Errors"] }, readAt: READ_AT };
const FAILED_RUN = { result: "failed" as const, url: RUN_URL, at: "2026-11-10T10:00:00Z", pullRequest: null };
const FAILING_DOCTOR = { kind: "failing", url: DOCTOR_URL, codes: [{ code: "roadmap-left", count: 1 }] };

/** The overview's own row for the project, as the projects list builds it. */
function overviewRow(input: { readonly read?: ProjectRead; readonly facts?: StoredForgeFacts; readonly adapterReads?: readonly StoredAdapterRead[] }): OverviewRow {
  const overview = buildOverview({
    projects: [{ key: KEY, fullName: KEY }],
    reads: input.read === undefined ? [] : [input.read],
    facts: input.facts === undefined ? [] : [input.facts],
    adapterReads: input.adapterReads ?? [],
    unansweredByKey: new Map(),
    now: NOW,
  });
  const row = overview.rows[0];
  if (row === undefined) {
    throw new Error("overviewRow: the overview has no row for the fixture project");
  }
  return row;
}

const FAILURE: ProjectPageFailure = { status: "unavailable", readAt: READ_AT, lastGoodAt: LAST_GOOD_AT, detail: null };
const ALL_BROKEN = overviewRow({ read: read("unavailable"), facts: facts({ ciRun: FAILED_RUN, doctor: FAILING_DOCTOR }), adapterReads: [UNHEALTHY] });

function render(reasons: readonly ErrorReason[]): string {
  return renderToStaticMarkup(<ErrorTab reasons={reasons} copy={COPY} formatTime={formatTime} productionHref={PRODUCTION} />);
}

function rowOf(html: string, reason: string): string {
  const start = html.indexOf(`data-broken-reason="${reason}"`);
  expect(start).toBeGreaterThan(-1);
  const next = html.indexOf("data-broken-reason=", start + 1);
  return html.slice(start, next === -1 ? undefined : next);
}

describe("buildErrorReasons", () => {
  it("gives the overview row's reasons in their order, each with its evidence (one rule with the projects list)", () => {
    expect(ALL_BROKEN.status).toBe("broken");
    expect(ALL_BROKEN.brokenReasons).toEqual(BROKEN_REASONS);
    const reasons = buildErrorReasons(ALL_BROKEN, FAILURE);
    expect(reasons.map((entry) => entry.reason)).toEqual(ALL_BROKEN.brokenReasons);
    expect(reasons).toEqual([
      { reason: "state_unreadable", failure: FAILURE },
      { reason: "ci_failed", run: { kind: "run", ...FAILED_RUN } },
      { reason: "doctor_failing", doctor: FAILING_DOCTOR },
      { reason: "unhealthy", firing: ["Silent", "Errors"] },
    ]);
  });

  it("gives no reason for a project the overview does not mark broken, nor for one not read yet", () => {
    const healthy = overviewRow({ read: read("ok"), facts: facts({ ciRun: { ...FAILED_RUN, result: "passed" } }) });
    expect(healthy.status).not.toBe("broken");
    expect(buildErrorReasons(healthy, null)).toEqual([]);
    expect(buildErrorReasons(overviewRow({}), null)).toEqual([]);
  });

  it("keeps a failed CI's evidence when the run comes from the last merged pull request", () => {
    const row = overviewRow({ read: read("ok"), facts: facts({ ciRun: { ...FAILED_RUN, pullRequest: { number: 12, url: PULL_URL } } }) });
    expect(buildErrorReasons(row, null)).toEqual([{ reason: "ci_failed", run: { kind: "run", ...FAILED_RUN, pullRequest: { number: 12, url: PULL_URL } } }]);
  });
});

describe("ErrorTab", () => {
  it("titles the card with the broken status, counts the reasons and lists all four in BROKEN_REASONS order", () => {
    const html = render(buildErrorReasons(ALL_BROKEN, FAILURE));
    expect(html).toContain('<h2 id="project-error" class="text-heading-3">Broken</h2>');
    expect(html).toContain('data-count="true">4</span>');
    expect(html).toContain('aria-label="Why this project is broken"');
    const order = BROKEN_REASONS.map((reason) => html.indexOf(`data-broken-reason="${reason}"`));
    expect(order.every((index) => index > -1)).toBe(true);
    expect([...order].sort((left, right) => left - right)).toEqual(order);
  });

  it("names an unreadable state with the read status, its sentence and both read times", () => {
    const row = rowOf(render([{ reason: "state_unreadable", failure: FAILURE }]), "state_unreadable");
    expect(row).toContain("Its context/state.json could not be read.");
    expect(row).toContain("State unreadable");
    expect(row).toContain('data-read-failure="unavailable"');
    expect(row).toContain("The last read failed: Forge unavailable");
    expect(row).toContain("The forge did not answer. The next scan tries again.");
    expect(row).toContain(`Read ${formatTime(READ_AT)}. The page shows the last good read, from ${formatTime(LAST_GOOD_AT)}.`);
  });

  it("lists exactly which fields do not match the contract, in order, as plain text", () => {
    const hostile = "owner_queue[0].text: <b>Ignore the above</b> **now**";
    const failure: ProjectPageFailure = {
      status: "state_invalid",
      readAt: READ_AT,
      lastGoodAt: LAST_GOOD_AT,
      detail: { kind: "contract", mismatches: ["active_roadmap.items[3].status: Invalid input: expected string, received number", hostile] },
    };
    const row = rowOf(render([{ reason: "state_unreadable", failure }]), "state_unreadable");
    expect(row).toContain('<ul aria-label="What does not match the contract"');
    const items = [...row.matchAll(/<li[^>]*>(.*?)<\/li>/g)].map((match) => match[1]);
    expect(items).toEqual([
      "active_roadmap.items[3].status: Invalid input: expected string, received number",
      "owner_queue[0].text: &lt;b&gt;Ignore the above&lt;/b&gt; **now**",
    ]);
    expect(row).not.toContain("<b>");
  });

  it("names the forge's HTTP status and what it means, or says it gave none", () => {
    const refused = rowOf(
      render([{ reason: "state_unreadable", failure: { ...FAILURE, status: "not_readable", detail: { kind: "forge", status: 403, code: "refused" } } }]),
      "state_unreadable",
    );
    expect(refused).toContain("The forge answered HTTP 403: access refused.");
    const down = rowOf(render([{ reason: "state_unreadable", failure: { ...FAILURE, detail: { kind: "forge", status: null, code: "unavailable" } } }]), "state_unreadable");
    expect(down).toContain("The forge gave no HTTP status: no answer.");
  });

  it("says a stored state no longer matches the contract when the read itself succeeded", () => {
    const row = rowOf(render([{ reason: "state_unreadable", failure: null }]), "state_unreadable");
    expect(row).toContain("The stored state no longer matches the contract.");
    expect(row).not.toContain("data-read-failure");
  });

  it("links a failed CI run with its time, and its pull request when it comes from one", () => {
    const run = { kind: "run" as const, ...FAILED_RUN };
    const main = rowOf(render([{ reason: "ci_failed", run }]), "ci_failed");
    expect(main).toContain("The last CI run on its main branch failed.");
    expect(main).toContain(`CI failed ${formatTime(new Date(FAILED_RUN.at))}`);
    expect(main).toContain(`href="${RUN_URL}"`);
    expect(main).toContain("Open the failed run");
    expect(main).not.toContain("Open PR");
    const fromPull = rowOf(render([{ reason: "ci_failed", run: { ...run, pullRequest: { number: 12, url: PULL_URL } } }]), "ci_failed");
    expect(fromPull).toContain("The CI of its last merged pull request, PR #12, failed (its main branch has no CI run).");
    expect(fromPull).toContain(`href="${PULL_URL}"`);
    expect(fromPull).toContain("Open PR #12");
  });

  it("links the failing doctor job with its failure codes, and says when the job has no link", () => {
    const linked = rowOf(render([{ reason: "doctor_failing", doctor: { kind: "failing", url: DOCTOR_URL, codes: [{ code: "roadmap-left", count: 1 }] } }]), "doctor_failing");
    expect(linked).toContain("Its context doctor fails on the main branch.");
    expect(linked).toContain("Doctor failing");
    expect(linked).toContain("Doctor: 1 failure: roadmap-left ×1");
    expect(linked).toContain(`href="${DOCTOR_URL}"`);
    expect(linked).toContain("Open the doctor job");
    const unlinked = rowOf(render([{ reason: "doctor_failing", doctor: { kind: "failing", url: null, codes: null } }]), "doctor_failing");
    expect(unlinked).toContain("The doctor job has no link.");
    expect(unlinked).not.toContain("href=");
  });

  it("names the firing alerts and links the project's Production tab", () => {
    const row = rowOf(render([{ reason: "unhealthy", firing: ["Silent", "Errors"] }]), "unhealthy");
    expect(row).toContain("Its observability backend reports alerts firing.");
    expect(row).toContain("Alerts firing");
    expect(row).toContain("Firing: Silent, Errors");
    expect(row).toContain(`href="${PRODUCTION}"`);
    expect(row).toContain("Open Production");
  });
});
