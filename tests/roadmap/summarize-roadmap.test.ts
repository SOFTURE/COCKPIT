import { describe, expect, it } from "vitest";
import type { ProjectState } from "../../src/state/state-schema.ts";
import { summarizeRoadmaps } from "../../src/roadmap/summarize-roadmap.ts";
import { createStateFixture } from "../support/state-fixture.ts";

type ActiveItem = NonNullable<ProjectState["active_roadmap"]>["items"][number];

function activeItem(id: string, status: string, stage: string | null = null): ActiveItem {
  return { id, change_id: null, outcome: `outcome of ${id}`, status, stage, since: null, detail: null, prerequisites: [], mode: "autonomous" };
}

function queued(slug: string, done: number, total: number, statuses: readonly string[] = []): ProjectState["queued"][number] {
  return {
    slug,
    title: `Title ${slug}`,
    status: "queued",
    path: `context/foundation/roadmaps/${slug}.md`,
    start_condition: `after ${slug} is agreed`,
    done,
    total,
    items: statuses.map((status, index) => ({ id: `QU-${String(index + 1)}`, change_id: null, outcome: null, status })),
  };
}

describe("summarizeRoadmaps and the owner's entries", () => {
  it("counts neither the release entry nor a step held until its release", () => {
    const source = "context/foundation/roadmap.md#At a glance";
    const state = createStateFixture({
      owner_queue: [
        { id: "oq-1", kind: "word", source, item: null, since: null, text: "release: AL-1 merged and waiting for a release" },
        { id: "oq-2", kind: "step", source, item: "AL-1", since: null, text: "AL-1: refresh the tools after the release" },
        { id: "oq-3", kind: "step", source, item: "AL-2", since: null, text: "AL-2: set the domain" },
      ],
    });
    expect(summarizeRoadmaps(state, { includeDone: false })[0]?.waitingForOwner).toBe(1);
    expect(summarizeRoadmaps(state, { includeDone: false, deployedAt: "2026-11-02T10:00:00Z" })[0]?.waitingForOwner).toBe(2);
  });
});

const ACTIVE_STATE = createStateFixture({
  active_roadmap: {
    slug: "alpha-v2",
    title: "Alpha v2",
    status: "ready",
    version: "3",
    path: "context/foundation/roadmap.md",
    done: 2,
    total: 9,
    items: [
      activeItem("AL-1", "done"),
      activeItem("AL-2", "done_code"),
      activeItem("AL-3", "in_progress", "implement 2/3"),
      activeItem("AL-4", "ready_to_merge"),
      activeItem("AL-5", "blocked"),
      activeItem("AL-6", "ready"),
      activeItem("AL-7", "proposed"),
      activeItem("AL-8", "carried (to roadmaps/roadmap-later.md LT-1, #4)"),
      activeItem("AL-9", "dropped"),
    ],
  },
  owner_queue: [
    { id: "oq-1", kind: "decision", source: "context/foundation/roadmap.md", item: "AL-5", since: null, text: "Pick one" },
    { id: "oq-2", kind: "step", source: "context/foundation/roadmap.md#before-the-next-release", item: null, since: null, text: "Add a key" },
    { id: "oq-3", kind: "word", source: "context/workflow.json#routines", item: null, since: null, text: "Confirm" },
  ],
});

describe("summarizeRoadmaps", () => {
  it("counts an active roadmap's items in every status group exactly", () => {
    const [card] = summarizeRoadmaps(ACTIVE_STATE, { includeDone: false });
    expect(card).toEqual({
      slug: "alpha-v2",
      kind: "active",
      title: "Alpha v2",
      status: "ready",
      startCondition: null,
      path: "context/foundation/roadmap.md",
      done: 2,
      total: 9,
      openItems: 6,
      inProgress: 2,
      blocked: 1,
      waitingForOwner: 2,
      nextItems: [
        { id: "AL-3", outcome: "outcome of AL-3", status: "in_progress", stage: "implement 2/3" },
        { id: "AL-4", outcome: "outcome of AL-4", status: "ready_to_merge", stage: null },
        { id: "AL-5", outcome: "outcome of AL-5", status: "blocked", stage: null },
        { id: "AL-6", outcome: "outcome of AL-6", status: "ready", stage: null },
        { id: "AL-7", outcome: "outcome of AL-7", status: "proposed", stage: null },
      ],
    });
  });

  it("keeps a queued roadmap's start condition and names no stage", () => {
    const state = createStateFixture({ active_roadmap: null, queued: [queued("beta-v2", 0, 2, ["ready", "proposed"])], owner_queue: [] });
    expect(summarizeRoadmaps(state, { includeDone: false })).toEqual([
      {
        slug: "beta-v2",
        kind: "queued",
        title: "Title beta-v2",
        status: "queued",
        startCondition: "after beta-v2 is agreed",
        path: "context/foundation/roadmaps/beta-v2.md",
        done: 0,
        total: 2,
        openItems: 2,
        inProgress: 0,
        blocked: 0,
        waitingForOwner: 0,
        nextItems: [
          { id: "QU-1", outcome: null, status: "ready", stage: null },
          { id: "QU-2", outcome: null, status: "proposed", stage: null },
        ],
      },
    ]);
  });

  it("names at most five open items, in file order", () => {
    const state = createStateFixture({ active_roadmap: null, queued: [queued("many", 0, 7, ["ready", "done", "ready", "ready", "ready", "ready", "ready"])], owner_queue: [] });
    const [card] = summarizeRoadmaps(state, { includeDone: false });
    expect(card?.nextItems.map((item) => item.id)).toEqual(["QU-1", "QU-3", "QU-4", "QU-5", "QU-6"]);
  });

  it("leaves a fully done queued roadmap out, and keeps it with includeDone", () => {
    const state = createStateFixture({ active_roadmap: null, queued: [queued("finished", 3, 3), queued("open", 1, 3), queued("empty", 0, 0)], owner_queue: [] });
    expect(summarizeRoadmaps(state, { includeDone: false }).map((card) => card.slug)).toEqual(["open", "empty"]);
    expect(summarizeRoadmaps(state, { includeDone: true }).map((card) => card.slug)).toEqual(["finished", "open", "empty"]);
  });

  it("gives no roadmap for a state with no active and no queued roadmap", () => {
    expect(summarizeRoadmaps(createStateFixture({ active_roadmap: null, queued: [] }), { includeDone: true })).toEqual([]);
  });

  it("lists an active roadmap without a slug under the page's own slug", () => {
    const state = createStateFixture();
    const active = state.active_roadmap;
    if (active === null) throw new Error("fixture has an active roadmap");
    const [card] = summarizeRoadmaps({ ...state, active_roadmap: { ...active, slug: null } }, { includeDone: false });
    expect(card?.slug).toBe("active");
  });

  it("counts a dropped item as no open work, and a queued roadmap with nothing else as done", () => {
    const state = createStateFixture({ active_roadmap: null, queued: [queued("finished", 1, 2, ["done", "dropped"]), queued("open", 1, 3, ["done", "dropped", "ready"])], owner_queue: [] });
    expect(summarizeRoadmaps(state, { includeDone: false }).map((card) => [card.slug, card.openItems])).toEqual([["open", 1]]);
  });
});
