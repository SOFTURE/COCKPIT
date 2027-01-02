import { describe, expect, it } from "vitest";
import { inboxAnswerSchema, projectDetailAnswerSchema } from "../../cli/answer-schemas.ts";
import { buildInbox } from "../../src/inbox/build-inbox.ts";
import { toInboxAnswer, toOverviewAnswer, toProjectDetailAnswer } from "../../src/mcp/answers.ts";
import { buildOverview } from "../../src/overview/build-overview.ts";
import type { ReleaseFreshness } from "../../src/adapters/deploy/freshness-state.ts";
import { buildFreshness, freshnessRead, UI_BUMP } from "../support/release-freshness.ts";
import { buildFixtureInbox, buildFixtureOverview, FIXTURE_NOW, HOSTILE_TEXT, FIXTURE_CI_USAGE } from "./cockpit-fixture.ts";

describe("the MCP answers", () => {
  const inbox = buildFixtureInbox();
  const overview = buildFixtureOverview(inbox);

  it("answers the overview with every project in the screen's groups and numbers", () => {
    const answer = toOverviewAnswer(overview, FIXTURE_CI_USAGE);
    expect(answer.projectCount).toBe(2);
    expect(answer.groups.map((group) => group.status)).toEqual(overview.groups.map((group) => group.status));
    const alpha = answer.groups.flatMap((group) => group.projects).find((project) => project.project === "example-org/alpha-app");
    expect(alpha).toEqual({
      project: "example-org/alpha-app",
      status: "waiting",
      brokenReasons: [],
      read: { status: "ok", at: "2026-11-10T11:30:00.000Z" },
      numbers: { activeRoadmap: { slug: "alpha-v1", title: "Alpha v1", done: 1, total: 3 }, queued: 0, openChanges: 0, waiting: 2, unanswered: 2, awaitingRelease: null },
      release: { version: "v0.4.1", date: "2026-11-03", source: "release", lastDeployAt: null },
      unreleased: null,
      autoDeploy: null,
      releaseDue: false,
      releaseDueReasons: [],
      ci: { kind: "run", result: "passed", url: "https://forge.example.test/run/1", at: "2026-11-10T10:00:00Z", pullRequest: null },
      qualityReview: { kind: "none" },
      doctor: { kind: "ok", url: null },
      health: { kind: "none" },
      logErrors: null,
    });
  });

  describe("what waits for a release (RF-3)", () => {
    const ALPHA = "example-org/alpha-app";
    const getAlpha = (freshness?: ReleaseFreshness) =>
      toOverviewAnswer(buildFixtureOverview(inbox, freshness === undefined ? [] : [freshnessRead(ALPHA, freshness)]), FIXTURE_CI_USAGE)
        .groups.flatMap((group) => group.projects)
        .find((project) => project.project === ALPHA);
    const before = getAlpha();
    const RELEASE = { version: "v0.4.1", date: "2026-11-03", source: "release" };
    const WAITING = { prs: 3, isLowerBound: false, items: 2, isItemsLowerBound: false, packages: [UI_BUMP], daysSinceRelease: 9 };

    it.each<[string, ReleaseFreshness, object]>([
      [
        "due",
        buildFreshness({ packages: [UI_BUMP] }),
        { release: { ...RELEASE, lastDeployAt: "2026-11-01T12:10:00Z" }, unreleased: WAITING, autoDeploy: false, releaseDue: true, releaseDueReasons: ["softure_packages"] },
      ],
      [
        "not due yet",
        buildFreshness({ packages: [UI_BUMP], publishedAt: "2026-11-08T12:00:00Z", lastDeploy: null }),
        { release: { ...RELEASE, lastDeployAt: null }, unreleased: { ...WAITING, daysSinceRelease: 2 }, autoDeploy: false, releaseDue: false, releaseDueReasons: [] },
      ],
      [
        "deployed on merge",
        buildFreshness({ packages: [UI_BUMP], autoDeploy: true }),
        { release: { ...RELEASE, lastDeployAt: "2026-11-01T12:10:00Z" }, unreleased: WAITING, autoDeploy: true, releaseDue: false, releaseDueReasons: [] },
      ],
      [
        "without a published release",
        { autoDeploy: false, lastDeploy: null, release: { kind: "none" } },
        { release: { ...RELEASE, lastDeployAt: null }, unreleased: null, autoDeploy: false, releaseDue: false, releaseDueReasons: [] },
      ],
      [
        "with facts nobody could read",
        buildFreshness({ pullRequests: null, items: null, packages: null }),
        {
          release: { ...RELEASE, lastDeployAt: "2026-11-01T12:10:00Z" },
          unreleased: { prs: null, isLowerBound: false, items: null, isItemsLowerBound: false, packages: null, daysSinceRelease: 9 },
          autoDeploy: false,
          releaseDue: false,
          releaseDueReasons: [],
        },
      ],
    ])("answers a project %s, every earlier field unchanged", (_name, freshness, expected) => {
      expect(getAlpha(freshness)).toEqual({ ...before, ...expected });
    });

    it("keeps the release null for a project that has none", () => {
      const rows = buildFixtureOverview(inbox, [freshnessRead(ALPHA, { autoDeploy: false, lastDeploy: null, release: { kind: "none" } })]).groups;
      const answer = toOverviewAnswer({ rows: [], statusByKey: new Map(), groups: rows.map((group) => ({ ...group, rows: group.rows.map((row) => ({ ...row, release: null })) })) }, FIXTURE_CI_USAGE);
      expect(answer.groups.flatMap((group) => group.projects).map((project) => project.release)).toEqual([null, null]);
    });

    it("gives get_project the same values, and the CLI's schema keeps all of them", () => {
      const overviewWithFacts = buildFixtureOverview(inbox, [freshnessRead(ALPHA, buildFreshness({ packages: [UI_BUMP] }))]);
      const detail = toProjectDetailAnswer(overviewWithFacts, inbox, ALPHA);
      if (!detail.ok) throw new Error(detail.error);
      const expected = getAlpha(buildFreshness({ packages: [UI_BUMP] }));
      expect(detail.value.project).toEqual(expected);
      const { release, unreleased, autoDeploy, releaseDue, releaseDueReasons } = projectDetailAnswerSchema.parse(JSON.parse(JSON.stringify(detail.value))).project;
      expect(expected).toMatchObject({ release, unreleased, autoDeploy, releaseDue, releaseDueReasons });
      expect(unreleased?.packages).toEqual([UI_BUMP]);
    });
  });

  it("answers the inbox oldest first with the unanswered count, as the screen lists it", () => {
    const answer = toInboxAnswer(inbox);
    expect(answer.unansweredCount).toBe(2);
    expect(answer.entries).toEqual([
      {
        project: "example-org/alpha-app",
        id: "oq-1a2b3c",
        kind: "decision",
        text: HOSTILE_TEXT,
        title: null,
        why: null,
        what: null,
        steps: [],
        answerMeanings: null,
        refs: [],
        origin: null,
        item: "AL-2",
        items: ["AL-2"],
        sameSteps: [],
        source: "context/foundation/roadmap.md",
        since: "2026-11-01",
        ageDays: 9,
        answer: { kind: "open" },
        previousAnswer: null,
      },
      expect.objectContaining({ id: "oq-4d5e6f", kind: "secret", ageDays: 2 }),
    ]);
    expect(answer.history).toEqual([]);
  });

  it("answers what the project wrote for the owner: why, the steps and what each answer starts", () => {
    const [row] = inbox.rows;
    if (row === undefined) throw new Error("the fixture inbox is empty");
    const written = {
      title: "Choose the mail provider",
      why: "Without it no message leaves the app.",
      what: "Pick one of the two offers.",
      steps: ["Open the comparison.", "Pick a provider."],
      answers: { yes: "The project sets up the first offer.", no: "AL-2 is dropped." },
      refs: [{ label: "Comparison", path: "docs/mail.md" }],
      origin: "Alpha v1",
    };
    const answer = toInboxAnswer({ ...inbox, rows: [{ ...row, entry: { ...row.entry, ...written } }] });
    const { answers, ...rest } = written;
    expect(answer.entries[0]).toMatchObject({ ...rest, answerMeanings: answers });
    // The CLI prints the same fields with --json.
    expect(inboxAnswerSchema.parse(answer).entries[0]).toMatchObject({ ...rest, answerMeanings: answers });
  });

  it("says who gave an earlier answer and to what kind of entry", () => {
    const row = { projectName: "example-org/alpha-app", entryText: "Set the DNS record", entryKind: "step", answer: "yes", note: null, answeredBy: "Ada Example", answeredAt: FIXTURE_NOW, issueNumber: 9, issueUrl: "https://forge.example.test/issues/9", done: true } as const;
    expect(toInboxAnswer({ ...inbox, history: [row] }).history).toEqual([
      { project: "example-org/alpha-app", text: "Set the DNS record", kind: "step", answer: "yes", answeredBy: "Ada Example", note: null, answeredAt: FIXTURE_NOW.toISOString(), issueNumber: 9, issueUrl: "https://forge.example.test/issues/9", done: true },
    ]);
  });

  it("answers an empty inbox and overview when nothing is watched", () => {
    const empty = buildInbox([], FIXTURE_NOW, "Europe/Warsaw");
    expect(toInboxAnswer(empty)).toEqual({ unansweredCount: 0, entries: [], history: [] });
    const nothing = buildOverview({ projects: [], reads: [], facts: [], unansweredByKey: new Map(), now: FIXTURE_NOW });
    expect(toOverviewAnswer(nothing, FIXTURE_CI_USAGE)).toMatchObject({ projectCount: 0, groups: [] });
  });

  it("answers one project's row and only its entries, whatever the letter case", () => {
    const detail = toProjectDetailAnswer(overview, inbox, " Example-Org/Alpha-App ");
    expect(detail.ok).toBe(true);
    if (!detail.ok) return;
    expect(detail.value.project.project).toBe("example-org/alpha-app");
    expect(detail.value.entries.map((entry) => entry.id)).toEqual(["oq-1a2b3c", "oq-4d5e6f"]);
    const beta = toProjectDetailAnswer(overview, inbox, "example-org/beta-app");
    expect(beta.ok && beta.value.entries).toEqual([]);
  });

  it("refuses a malformed name and a project nobody watches", () => {
    expect(toProjectDetailAnswer(overview, inbox, "alpha-app")).toEqual({ ok: false, error: "mcp.project_invalid" });
    expect(toProjectDetailAnswer(overview, inbox, "example-org/omega-app")).toEqual({ ok: false, error: "mcp.project_unknown" });
  });
});

describe("the CI cost in the overview answer", () => {
  it("carries the values of the Projects screen, with times as text", () => {
    const { ciUsage } = toOverviewAnswer(buildFixtureOverview(buildFixtureInbox()), FIXTURE_CI_USAGE);

    expect(ciUsage).toMatchObject({
      month: "2026-11",
      readAt: "2026-11-10T11:30:00.000Z",
      budgetUsd: 50,
      spentUsd: 12.13,
      remainingUsd: 37.87,
      minutes: 10_000,
      projects: [{ project: "example-org/alpha-app", usd: 12.13 }, { project: "example-org/beta-app", usd: 0 }],
      workflows: [{ project: "example-org/alpha-app", workflow: "ci", usd: 12.13 }],
      incompleteProjects: ["example-org/beta-app"],
    });
    expect(ciUsage.thresholds.map(({ crossedAt }) => crossedAt)).toEqual(["2026-11-10T11:30:00.000Z", null, null, null, null]);
  });
});
