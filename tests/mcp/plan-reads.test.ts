import { describe, expect, it } from "vitest";
import { en } from "../../messages/en.ts";
import { findPlanGroup, getPlanItemUrl, resolvePlanBoardFilter, toPlanBoardAnswer, type PlanBoardFilter } from "../../src/mcp/plan-reads.ts";
import { buildOverview, type Overview } from "../../src/overview/build-overview.ts";
import { buildPlanBoard, planPickKey, type PlanBoard, type PlanGroupFilter, type PlanRead } from "../../src/plan/build-plan-board.ts";
import { formatPromotionMarker } from "../../src/roadmap/promotion-marker.ts";
import type { ProjectState } from "../../src/state/state-schema.ts";
import { createStateFixture } from "../support/state-fixture.ts";
import { buildFixtureInbox, buildFixtureOverview, buildFixturePlanBoard, FIXTURE_GROUPS } from "./cockpit-fixture.ts";

const ORIGIN = "https://cockpit.example.test";
const ALPHA = "example-org/alpha-app";
const BETA = "example-org/beta-app";
const GAMMA = "example-org/gamma-app";
const READ_AT = new Date("2026-11-10T11:30:00Z");
const NOW = new Date("2026-11-10T12:00:00Z");
const COLUMNS = en.plan.columns;

type ActiveItem = NonNullable<ProjectState["active_roadmap"]>["items"][number];

function activeItem(id: string, status: string, extra: Partial<ActiveItem> = {}): ActiveItem {
  return { id, change_id: null, outcome: `outcome of ${id}`, status, stage: null, since: null, detail: null, prerequisites: [], mode: "autonomous", ...extra };
}

/** alpha-app fills every column: Backlog AV-1, Next AV-2 (picked), Sent AL-3 (blocked) and AV-3 (promoted), In progress AL-2, Done AL-1. */
const ALPHA_STATE = createStateFixture({
  active_roadmap: {
    slug: "alpha-v1",
    title: "Alpha v1",
    status: "ready",
    version: "1",
    path: "context/foundation/roadmap.md",
    done: 1,
    total: 3,
    items: [
      activeItem("AL-1", "done_code", { detail: "waiting: release" }),
      activeItem("AL-2", "in_progress", { stage: "implement 1/2" }),
      activeItem("AL-3", "blocked", { detail: "SOFTURE/AI#1", prerequisites: ["AL-2"] }),
    ],
  },
  queued: [
    {
      slug: "alpha-v2",
      title: "Alpha v2",
      status: "queued",
      path: "context/foundation/roadmaps/alpha-v2.md",
      start_condition: null,
      done: 0,
      total: 3,
      items: [
        { id: "AV-1", change_id: null, outcome: "outcome of AV-1", status: "ready" },
        { id: "AV-2", change_id: null, outcome: "outcome of AV-2", status: "proposed" },
        { id: "AV-3", change_id: null, outcome: "outcome of AV-3", status: "ready" },
      ],
    },
  ],
});

const BETA_STATE = createStateFixture({
  project: "beta-app",
  active_roadmap: null,
  queued: [
    {
      slug: "beta-v2",
      title: "Beta v2",
      status: "queued",
      path: "context/foundation/roadmaps/beta-v2.md",
      start_condition: null,
      done: 0,
      total: 1,
      items: [{ id: "BE-1", change_id: null, outcome: "outcome of BE-1", status: "ready" }],
    },
  ],
});

const PROMOTION = {
  number: 7,
  title: "promote AV-3",
  state: "open",
  body: `text\n${formatPromotionMarker({ roadmap: "alpha-v2", item: "AV-3" })}`,
  url: "https://forge.example.test/example-org/alpha-app/issues/7",
  createdAt: "2026-11-09T10:00:00Z",
  closedAt: null,
};

const PROJECTS = [
  { key: ALPHA, fullName: ALPHA, groupId: 1 },
  { key: BETA, fullName: BETA, groupId: null },
  { key: GAMMA, fullName: GAMMA, groupId: 1 },
];

const READS: PlanRead[] = [
  { key: ALPHA, state: ALPHA_STATE, issues: [PROMOTION] },
  { key: BETA, state: BETA_STATE, issues: [] },
  { key: GAMMA, state: null, issues: [] },
];

const GROUPS = [{ id: 1, name: "Clients" }, { id: 2, name: "Internal" }];

function board(filter: PlanGroupFilter = { kind: "all" }): PlanBoard {
  return buildPlanBoard({ projects: PROJECTS, reads: READS, filter, picks: [planPickKey(ALPHA, "alpha-v2", "AV-2")] });
}

function overview(): Overview {
  return buildOverview({
    projects: PROJECTS,
    reads: [
      { key: ALPHA, status: "ok", issuesStatus: "ok", state: ALPHA_STATE, issues: [], readAt: READ_AT, lastGoodAt: READ_AT, failureDetail: null },
      { key: BETA, status: "ok", issuesStatus: "ok", state: BETA_STATE, issues: [], readAt: new Date("2026-11-10T11:00:00Z"), lastGoodAt: READ_AT, failureDetail: null },
    ],
    facts: [],
    unansweredByKey: new Map(),
    now: NOW,
  });
}

function select(input: { project?: string; group?: string }): PlanBoardFilter {
  const resolved = resolvePlanBoardFilter({ overview: overview(), groups: GROUPS, ...input });
  if (!resolved.ok) throw new Error(resolved.error);
  return resolved.value;
}

function item(id: string, slug: string, values: Record<string, unknown>) {
  return {
    id,
    outcome: `outcome of ${id}`,
    status: "ready",
    stage: null,
    blocked: false,
    blockedReason: null,
    waitsForDeploy: false,
    prerequisites: [],
    issue: null,
    itemUrl: `${ORIGIN}/projects/${ALPHA}/roadmaps/${slug}#item-${id}`,
    ...values,
  };
}

const ALPHA_V1 = { project: ALPHA, slug: "alpha-v1", title: "Alpha v1", kind: "active", done: 1, total: 3, pageUrl: `${ORIGIN}/projects/${ALPHA}/roadmaps/alpha-v1` };
const ALPHA_V2 = { project: ALPHA, slug: "alpha-v2", title: "Alpha v2", kind: "queued", done: 0, total: 3, pageUrl: `${ORIGIN}/projects/${ALPHA}/roadmaps/alpha-v2` };

describe("the get_plan_board answer", () => {
  it("answers every column in the page's order with its roadmaps and items, in one exact shape", () => {
    const answer = toPlanBoardAnswer({ board: board(), overview: overview(), appOrigin: ORIGIN, columnTitles: COLUMNS, selection: select({ project: ALPHA }), groups: GROUPS });
    expect(answer).toEqual({
      readAt: "2026-11-10T11:30:00.000Z",
      filter: { project: ALPHA, group: null },
      groups: ["Clients", "Internal"],
      columns: [
        { column: "backlog", title: "Backlog", count: 1, roadmaps: [{ ...ALPHA_V2, items: [item("AV-1", "alpha-v2", {})] }] },
        { column: "next", title: "Next", count: 1, roadmaps: [{ ...ALPHA_V2, items: [item("AV-2", "alpha-v2", { status: "proposed" })] }] },
        {
          column: "sent",
          title: "Sent",
          count: 2,
          roadmaps: [
            { ...ALPHA_V1, items: [item("AL-3", "alpha-v1", { status: "blocked", blocked: true, blockedReason: "SOFTURE/AI#1", prerequisites: ["AL-2"] })] },
            { ...ALPHA_V2, items: [item("AV-3", "alpha-v2", { issue: { number: 7, url: PROMOTION.url } })] },
          ],
        },
        { column: "in_progress", title: "In progress", count: 1, roadmaps: [{ ...ALPHA_V1, items: [item("AL-2", "alpha-v1", { status: "in_progress", stage: "implement 1/2" })] }] },
        { column: "done", title: "Done", count: 1, roadmaps: [{ ...ALPHA_V1, items: [item("AL-1", "alpha-v1", { status: "done_code", waitsForDeploy: true })] }] },
      ],
      notReadable: [],
    });
  });

  it("answers every project with the column counts of the page and names the projects whose state does not read", () => {
    const answer = toPlanBoardAnswer({ board: board(), overview: overview(), appOrigin: ORIGIN, columnTitles: COLUMNS, selection: select({}), groups: GROUPS });
    expect(answer.columns.map((column) => [column.column, column.count, column.roadmaps.map((roadmap) => `${roadmap.project}#${roadmap.slug}`)])).toEqual([
      ["backlog", 2, [`${ALPHA}#alpha-v2`, `${BETA}#beta-v2`]],
      ["next", 1, [`${ALPHA}#alpha-v2`]],
      ["sent", 2, [`${ALPHA}#alpha-v1`, `${ALPHA}#alpha-v2`]],
      ["in_progress", 1, [`${ALPHA}#alpha-v1`]],
      ["done", 1, [`${ALPHA}#alpha-v1`]],
    ]);
    expect(answer.columns.map((column) => column.count)).toEqual(board().columns.map((column) => column.count));
    expect(answer.notReadable).toEqual([GAMMA]);
    expect(answer.filter).toEqual({ project: null, group: null });
    expect(answer.readAt).toBe("2026-11-10T11:30:00.000Z");
  });

  it("narrows to one group's projects through the board's own filter", () => {
    const selection = select({ group: "  clients " });
    expect(selection.filter).toEqual({ kind: "group", id: 1 });
    const answer = toPlanBoardAnswer({ board: board(selection.filter), overview: overview(), appOrigin: ORIGIN, columnTitles: COLUMNS, selection, groups: GROUPS });
    expect(answer.filter).toEqual({ project: null, group: "Clients" });
    expect(answer.columns.find((column) => column.column === "backlog")?.roadmaps.map((roadmap) => roadmap.slug)).toEqual(["alpha-v2"]);
    expect(answer.notReadable).toEqual([GAMMA]);
  });

  it("answers five empty columns for a board with no items", () => {
    const empty = buildPlanBoard({ projects: [], reads: [], filter: { kind: "all" } });
    const answer = toPlanBoardAnswer({ board: empty, overview: overview(), appOrigin: ORIGIN, columnTitles: COLUMNS, selection: select({ group: "Internal" }), groups: GROUPS });
    expect(answer.columns).toEqual([
      { column: "backlog", title: "Backlog", count: 0, roadmaps: [] },
      { column: "next", title: "Next", count: 0, roadmaps: [] },
      { column: "sent", title: "Sent", count: 0, roadmaps: [] },
      { column: "in_progress", title: "In progress", count: 0, roadmaps: [] },
      { column: "done", title: "Done", count: 0, roadmaps: [] },
    ]);
    expect(answer.notReadable).toEqual([]);
    expect(answer.readAt).toBeNull();
  });

  it("names its columns in the app's locale and keeps the column keys", async () => {
    const { pl } = await import("../../messages/pl.ts");
    const answer = toPlanBoardAnswer({ board: board(), overview: overview(), appOrigin: ORIGIN, columnTitles: pl.plan.columns, selection: select({}), groups: GROUPS });
    expect(answer.columns.map((column) => [column.column, column.title])).toEqual(Object.entries(pl.plan.columns));
    expect(answer.columns.find((column) => column.column === "next")?.title).not.toBe(en.plan.columns.next);
  });
});

describe("the get_plan_board filter", () => {
  it("refuses an unknown or malformed project with the existing lookup errors", () => {
    expect(resolvePlanBoardFilter({ overview: overview(), groups: GROUPS, project: "example-org/omega-app" })).toEqual({ ok: false, error: "mcp.project_unknown" });
    expect(resolvePlanBoardFilter({ overview: overview(), groups: GROUPS, project: "not a repository" })).toEqual({ ok: false, error: "mcp.project_invalid" });
  });

  it("refuses an unknown group, and checks the project first", () => {
    expect(resolvePlanBoardFilter({ overview: overview(), groups: GROUPS, group: "Partners" })).toEqual({ ok: false, error: "mcp.group_unknown" });
    expect(resolvePlanBoardFilter({ overview: overview(), groups: GROUPS, project: "example-org/omega-app", group: "Partners" })).toEqual({ ok: false, error: "mcp.project_unknown" });
    expect(findPlanGroup([], "Clients")).toEqual({ ok: false, error: "mcp.group_unknown" });
  });

  it("combines a project and a group: a project outside the group shows no cards", () => {
    const selection = select({ project: BETA.toUpperCase(), group: "Clients" });
    expect(selection.row?.fullName).toBe(BETA);
    const answer = toPlanBoardAnswer({ board: board(selection.filter), overview: overview(), appOrigin: ORIGIN, columnTitles: COLUMNS, selection, groups: GROUPS });
    expect(answer.filter).toEqual({ project: BETA, group: "Clients" });
    expect(answer.columns.map((column) => column.count)).toEqual([0, 0, 0, 0, 0]);
  });

  it("links an item to its place on the roadmap page", () => {
    expect(getPlanItemUrl(ORIGIN, ALPHA, "alpha v2", "AV-1")).toBe(`${ORIGIN}/projects/${ALPHA}/roadmaps/alpha%20v2#item-AV-1`);
  });
});

describe("the fixture board the server reads", () => {
  it("places the fixture's items as the page would", () => {
    const answer = toPlanBoardAnswer({
      board: buildFixturePlanBoard({ kind: "all" }),
      overview: buildFixtureOverview(buildFixtureInbox()),
      appOrigin: ORIGIN,
      columnTitles: COLUMNS,
      selection: { row: null, group: null, filter: { kind: "all" } },
      groups: FIXTURE_GROUPS,
    });
    expect(answer.columns.map((column) => [column.column, column.roadmaps.flatMap((roadmap) => roadmap.items.map((entry) => entry.id))])).toEqual([
      ["backlog", ["BL-1"]],
      ["next", ["BL-2"]],
      ["sent", []],
      ["in_progress", []],
      ["done", ["AL-1", "AL-1"]],
    ]);
  });
});
