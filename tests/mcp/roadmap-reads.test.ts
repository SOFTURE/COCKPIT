import { describe, expect, it } from "vitest";
import { toOverviewAnswer } from "../../src/mcp/answers.ts";
import { toRoadmapAnswer, toRoadmapListAnswer } from "../../src/mcp/roadmap-reads.ts";
import { buildRoadmapView, findRoadmapTarget } from "../../src/roadmap/build-roadmap-view.ts";
import type { LoadedRoadmapView } from "../../src/roadmap/load-roadmap-view.ts";
import { createStateFixture } from "../support/state-fixture.ts";
import { ALPHA_ROADMAP, buildFixtureInbox, buildFixtureOverview, FIXTURE_READER, FIXTURE_STATES, HOSTILE_OUTCOME, HOSTILE_ROADMAP_TITLE, FIXTURE_CI_USAGE } from "./cockpit-fixture.ts";

const ORIGIN = "https://cockpit.example.test";
const ALPHA = "example-org/alpha-app";

function loadFromText(slug: string, text: string | null, state = FIXTURE_STATES[ALPHA]): LoadedRoadmapView {
  const target = findRoadmapTarget(state, slug);
  if (target === null) throw new Error(`no roadmap ${slug}`);
  const file = text === null ? ({ ok: false, kind: "unavailable" } as const) : ({ ok: true, value: text } as const);
  return { view: buildRoadmapView({ target, file }), fileLink: `https://forge.example.test/${target.path}`, promotions: [] };
}

describe("the list_roadmaps answer", () => {
  it("lists every project in the overview's order with a card per roadmap, in one exact shape", async () => {
    const overview = buildFixtureOverview(buildFixtureInbox());
    const states = await FIXTURE_READER.readProjectStates();
    const list = toRoadmapListAnswer({ overview, states, appOrigin: ORIGIN, includeDone: false });
    expect(list).toEqual({
      ok: true,
      value: {
        readAt: "2026-11-10T11:30:00.000Z",
        projects: [
          {
            project: ALPHA,
            readStatus: "ok",
            roadmaps: [
              {
                slug: "alpha-v1",
                kind: "active",
                title: "Alpha v1",
                status: "ready",
                startCondition: null,
                done: 1,
                total: 3,
                openItems: 2,
                inProgress: 0,
                blocked: 0,
                waitingForOwner: 2,
                nextItems: [],
                pageUrl: "https://cockpit.example.test/projects/example-org/alpha-app/roadmaps/alpha-v1",
              },
            ],
          },
          {
            project: "example-org/beta-app",
            readStatus: "ok",
            roadmaps: [
              expect.objectContaining({ slug: "alpha-v1", kind: "active" }),
              {
                slug: "beta-later",
                kind: "queued",
                title: HOSTILE_ROADMAP_TITLE,
                status: "queued",
                startCondition: "after alpha-v1 is released",
                done: 0,
                total: 2,
                openItems: 2,
                inProgress: 0,
                blocked: 0,
                waitingForOwner: 0,
                nextItems: [
                  { id: "BL-1", outcome: "export the notes", status: "ready", stage: null },
                  { id: "BL-2", outcome: "import the notes", status: "proposed", stage: null },
                ],
                pageUrl: "https://cockpit.example.test/projects/example-org/beta-app/roadmaps/beta-later",
              },
            ],
          },
        ],
      },
    });
  });

  it("gives the active roadmap the same done/total as the overview row", async () => {
    const overview = buildFixtureOverview(buildFixtureInbox());
    const list = toRoadmapListAnswer({ overview, states: await FIXTURE_READER.readProjectStates(), appOrigin: ORIGIN, includeDone: false });
    const rows = toOverviewAnswer(overview, FIXTURE_CI_USAGE).groups.flatMap((group) => group.projects);
    for (const project of list.ok ? list.value.projects : []) {
      const active = project.roadmaps.find((card) => card.kind === "active");
      const numbers = rows.find((row) => row.project === project.project)?.numbers?.activeRoadmap;
      expect(active && { slug: active.slug, done: active.done, total: active.total }).toEqual(numbers && { slug: numbers.slug, done: numbers.done, total: numbers.total });
    }
  });

  it("narrows to one project, keeps done queued roadmaps on request, and refuses an unknown project", async () => {
    const overview = buildFixtureOverview(buildFixtureInbox());
    const states = await FIXTURE_READER.readProjectStates();
    const beta = toRoadmapListAnswer({ overview, states, appOrigin: ORIGIN, project: "Example-Org/Beta-App", includeDone: true });
    expect(beta.ok && beta.value.projects.map((project) => [project.project, project.roadmaps.map((card) => card.slug)])).toEqual([["example-org/beta-app", ["alpha-v1", "beta-later", "beta-old"]]]);
    expect(toRoadmapListAnswer({ overview, states, appOrigin: ORIGIN, project: "example-org/omega-app", includeDone: false })).toEqual({ ok: false, error: "mcp.project_unknown" });
    expect(toRoadmapListAnswer({ overview, states, appOrigin: ORIGIN, project: "not a name", includeDone: false })).toEqual({ ok: false, error: "mcp.project_invalid" });
  });

  it("lists a project with no readable state with its read status and no roadmaps", () => {
    const overview = buildFixtureOverview(buildFixtureInbox());
    const list = toRoadmapListAnswer({ overview, states: new Map([[ALPHA, null]]), appOrigin: ORIGIN, includeDone: false });
    expect(list.ok && list.value.projects.map((project) => project.roadmaps)).toEqual([[], []]);
  });
});

describe("the get_roadmap answer", () => {
  it("answers the roadmap page's view in one exact shape, sizes tallied from the file", () => {
    const answer = toRoadmapAnswer({ project: ALPHA, loaded: loadFromText("alpha-v1", ALPHA_ROADMAP), appOrigin: ORIGIN });
    expect(answer).toEqual({
      project: ALPHA,
      slug: "alpha-v1",
      kind: "active",
      title: "Alpha v1",
      goal: "The owner signs in and keeps notes.",
      orders: [{ label: "Release", note: null, text: "after AL-3" }],
      status: "ready",
      version: "2",
      updated: "2026-11-09",
      startCondition: null,
      done: 1,
      total: 3,
      sizeTally: { M: 1, unsized: 1 },
      items: [
        { id: "AL-1", title: "First screen", outcome: "the first screen", status: "done", stage: null, size: "S", prerequisites: [], changeId: "first-screen", ownerStep: null },
        { id: "AL-2", title: "Mail", outcome: HOSTILE_OUTCOME, status: "ready", stage: null, size: "M", prerequisites: ["AL-1"], changeId: "mail", ownerStep: "add the mail key" },
        { id: "AL-3", title: null, outcome: "the first release", status: "proposed", stage: null, size: null, prerequisites: ["AL-2"], changeId: "release", ownerStep: null },
      ],
      ownerChecks: [{ section: "Owner decisions and checks", text: "**AL-2**: pick the mail provider", done: false }],
      openPromotions: [],
      promotable: false,
      fallback: null,
      pageUrl: "https://cockpit.example.test/projects/example-org/alpha-app/roadmaps/alpha-v1",
      fileUrl: "https://forge.example.test/context/foundation/roadmap.md",
    });
  });

  it("uses the heading's subtitle as the goal when the file names none", () => {
    const text = ALPHA_ROADMAP.replace("**Goal (owner, 2026-11-01).** The owner signs in and keeps notes.\n", "");
    expect(toRoadmapAnswer({ project: ALPHA, loaded: loadFromText("alpha-v1", text), appOrigin: ORIGIN }).goal).toBe("the first useful app");
  });

  it("is promotable only for a queued roadmap with an open item", () => {
    const queued = (statuses: string[]) =>
      createStateFixture({
        active_roadmap: null,
        queued: [{ slug: "later", title: "Later", status: "queued", path: "context/foundation/roadmaps/roadmap-later.md", start_condition: null, done: 0, total: statuses.length, items: statuses.map((status, index) => ({ id: `LT-${String(index + 1)}`, change_id: null, outcome: null, status })) }],
      });
    const answerFor = (statuses: string[]) => toRoadmapAnswer({ project: ALPHA, loaded: loadFromText("later", null, queued(statuses)), appOrigin: ORIGIN }).promotable;
    expect(answerFor(["ready", "done"])).toBe(true);
    expect(answerFor(["done", "dropped"])).toBe(false);
    expect(toRoadmapAnswer({ project: ALPHA, loaded: loadFromText("alpha-v1", ALPHA_ROADMAP), appOrigin: ORIGIN }).promotable).toBe(false);
  });

  it("says why it fell back and gives no sizes when the file read fails", () => {
    const answer = toRoadmapAnswer({ project: ALPHA, loaded: loadFromText("alpha-v1", null), appOrigin: ORIGIN });
    expect(answer.fallback).toBe("unavailable");
    expect(answer.sizeTally).toBeNull();
    expect(answer.goal).toBeNull();
    expect(answer.items).toEqual([{ id: "AL-1", title: null, outcome: "the first screen", status: "done", stage: null, size: null, prerequisites: [], changeId: "first-screen", ownerStep: null }]);
  });
});
