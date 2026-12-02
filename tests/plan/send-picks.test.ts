// PL-3: the owner's picks go to work, each through the roadmap page's own promotion, one after another; a sent pick
// leaves Next for Sent at once, a failed one stays, and the others still go.
import { ok } from "@softure-ai/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { findPlanPicks, insertPlanPick } from "../../modules/projects/plan-picks.ts";
import { findReads, recordRead } from "../../modules/projects/reads.ts";
import { createForgeClient } from "../../src/forge/client.ts";
import { buildPlanBoard } from "../../src/plan/build-plan-board.ts";
import type { PickRef } from "../../src/plan/plan-picks.ts";
import { sendPicks, type SendPicksDependencies } from "../../src/plan/send-picks.ts";
import { buildRoadmapView, findRoadmapTarget } from "../../src/roadmap/build-roadmap-view.ts";
import { promoteAndWake } from "../../src/roadmap/promote-and-wake.ts";
import { parseProjectState, type ProjectState } from "../../src/state/state-schema.ts";
import { TEST_FORGE_API } from "../support/fake-forge-routes.ts";
import { createMemoryForges, type MemoryForges } from "../support/memory-forge.ts";
import { createStateFixture } from "../support/state-fixture.ts";
import { createTestContext, TEST_START, type TestContext } from "../support/test-context.ts";
import { watchRepositories } from "../support/watch-repositories.ts";

const ALPHA = "example-org/alpha-app";
const BETA = "example-org/beta-app";

function queued(slug: string, ids: readonly string[]): ProjectState["queued"][number] {
  return {
    slug, title: `Title ${slug}`, status: "queued", path: `context/foundation/roadmaps/${slug}.md`, start_condition: null, done: 0, total: ids.length,
    items: ids.map((id) => ({ id, change_id: null, outcome: `outcome of ${id}`, status: "ready" })),
  };
}

const STATES: Readonly<Record<string, ProjectState>> = {
  [ALPHA]: createStateFixture({ active_roadmap: null, queued: [queued("alpha-v2", ["AV-1", "AV-2"])] }),
  [BETA]: createStateFixture({ active_roadmap: null, queued: [queued("beta-v2", ["BE-1"])] }),
};

function ref(repositoryKey: string, roadmapSlug: string, itemId: string): PickRef {
  return { repositoryKey, roadmapSlug, itemId };
}

const AV1 = ref(ALPHA, "alpha-v2", "AV-1");
const AV2 = ref(ALPHA, "alpha-v2", "AV-2");
const BE1 = ref(BETA, "beta-v2", "BE-1");

describe("sendPicks", () => {
  let context: TestContext;
  let forges: MemoryForges;
  let promoted: PickRef[];
  let deps: SendPicksDependencies;

  async function pick(...refs: PickRef[]) {
    for (const entry of refs) {
      const added = await insertPlanPick(context.db, { ...entry, pickedBy: "user-1", pickedByName: "Ada", pickedAt: TEST_START });
      if (!added.ok) throw new Error(`insertPlanPick: ${added.error}`);
    }
  }

  async function pickedIds(): Promise<string[]> {
    const picks = await findPlanPicks(context.db);
    return picks.ok ? picks.value.map((entry) => entry.itemId) : [];
  }

  /** The board's columns as `column: item IDs`, built from the stored reads as the page does. */
  async function columns(): Promise<Record<string, string[]>> {
    const reads = await findReads(context.db);
    const picks = await findPlanPicks(context.db);
    if (!reads.ok || !picks.ok) throw new Error("columns: reading failed");
    const board = buildPlanBoard({
      projects: [ALPHA, BETA].map((key) => ({ key, fullName: key, groupId: null })),
      reads: reads.value.map((read) => ({ key: read.key, state: read.state, issues: read.issues })),
      filter: { kind: "all" },
      picks: picks.value.map((entry) => `${entry.repositoryKey}|${entry.roadmapSlug}|${entry.itemId}`),
    });
    return Object.fromEntries(board.columns.map((column) => [column.key, column.groups.flatMap((group) => group.cards.map((card) => card.id))]));
  }

  beforeEach(async () => {
    context = await createTestContext();
    await watchRepositories(context.db, [ALPHA, BETA]);
    for (const key of [ALPHA, BETA]) {
      const read = await recordRead(context.db, { key, status: "ok", issuesStatus: "ok", state: STATES[key], issues: [], readAt: TEST_START });
      if (!read.ok) throw new Error(`recordRead: ${read.error}`);
    }
    forges = createMemoryForges([ALPHA, BETA], () => TEST_START);
    const client = createForgeClient({ token: "test-token", baseUrl: TEST_FORGE_API, fetch: forges.fetch });
    promoted = [];
    deps = {
      db: context.db,
      clock: context.clock,
      promote: async (entry) => {
        promoted.push(entry);
        const result = await promoteAndWake(
          {
            client,
            readRoadmap: (key, slug) => {
              const state = parseProjectState(STATES[key]);
              const target = state.ok ? findRoadmapTarget(state.value, slug) : null;
              return Promise.resolve(target === null ? null : { view: buildRoadmapView({ target, file: null }), fileLink: "https://forge.example.test/roadmap.md", promotions: [] });
            },
            getWake: () => Promise.resolve(null),
          },
          { repository: { key: entry.repositoryKey, fullName: entry.repositoryKey }, slug: entry.roadmapSlug, itemId: entry.itemId, requestedByName: "Ada" },
        );
        return result.ok ? ok(result.value.promotion) : result;
      },
    };
  });

  afterEach(async () => {
    await context.database.close();
  });

  it("sends three picks in two projects as three promotions with their item IDs and clears exactly those picks", async () => {
    await pick(AV1, BE1, AV2);

    const results = await sendPicks(deps, [AV1, BE1, AV2]);

    expect(promoted).toEqual([AV1, BE1, AV2]);
    expect(results).toEqual([
      { pick: AV1, status: "sent", issueNumber: 1, issueUrl: forges.get(ALPHA).issueUrl(1) },
      { pick: BE1, status: "sent", issueNumber: 1, issueUrl: forges.get(BETA).issueUrl(1) },
      { pick: AV2, status: "sent", issueNumber: 2, issueUrl: forges.get(ALPHA).issueUrl(2) },
    ]);
    expect(forges.get(ALPHA).issues.map((issue) => issue.body.match(/cockpit-promote: (\{.*\})/)?.[1])).toEqual([
      '{"roadmap":"alpha-v2","item":"AV-1"}',
      '{"roadmap":"alpha-v2","item":"AV-2"}',
    ]);
    expect(forges.get(BETA).issues).toHaveLength(1);
    expect(await pickedIds()).toEqual([]);
    // The board places them in Sent at once, before any scan.
    expect(await columns()).toMatchObject({ backlog: [], next: [], sent: ["AV-1", "AV-2", "BE-1"] });
  });

  it("clears only the picks it was given", async () => {
    await pick(AV1, BE1);

    await sendPicks(deps, [BE1]);

    expect(await pickedIds()).toEqual(["AV-1"]);
    expect(await columns()).toMatchObject({ next: ["AV-1"], sent: ["BE-1"] });
  });

  it("reports an item with an open promotion as already sent and creates nothing", async () => {
    await pick(AV1);
    await sendPicks(deps, [AV1]);
    await pick(AV1);

    const results = await sendPicks(deps, [AV1]);

    expect(results).toEqual([{ pick: AV1, status: "already_sent", issueNumber: 1, issueUrl: forges.get(ALPHA).issueUrl(1) }]);
    expect(forges.get(ALPHA).issues).toHaveLength(1);
    expect(await pickedIds()).toEqual([]);
    // The issue is stored once.
    const reads = await findReads(context.db);
    expect(reads.ok ? reads.value.find((read) => read.key === ALPHA)?.issues : null).toHaveLength(1);
  });

  it("keeps a pick whose issue the forge did not create, and still sends the others", async () => {
    await pick(AV1, BE1, AV2);
    forges.get(BETA).createFailures.push({ status: 502 });

    const results = await sendPicks(deps, [AV1, BE1, AV2]);

    expect(results.map((result) => result.status)).toEqual(["sent", "failed", "sent"]);
    expect(results[1]).toEqual({ pick: BE1, status: "failed", code: "promote.forge_unavailable" });
    expect(await pickedIds()).toEqual(["BE-1"]);
    expect(await columns()).toMatchObject({ next: ["BE-1"], sent: ["AV-1", "AV-2"] });
  });

  it("reports a project without the cockpit label as that project's failure", async () => {
    await pick(AV1, BE1);
    forges.get(ALPHA).labels.clear();

    const results = await sendPicks(deps, [AV1, BE1]);

    expect(results).toEqual([
      { pick: AV1, status: "failed", code: "promote.label_missing" },
      { pick: BE1, status: "sent", issueNumber: 1, issueUrl: forges.get(BETA).issueUrl(1) },
    ]);
    expect(forges.get(ALPHA).issues).toEqual([]);
    expect(await pickedIds()).toEqual(["AV-1"]);
  });

  it("reports an item no longer open in its roadmap as failed and keeps the pick", async () => {
    await pick(AV1);

    const results = await sendPicks(deps, [ref(ALPHA, "alpha-v2", "AV-9")]);

    expect(results).toEqual([{ pick: ref(ALPHA, "alpha-v2", "AV-9"), status: "failed", code: "promote.item_not_open" }]);
    expect(await pickedIds()).toEqual(["AV-1"]);
  });

  it("sends nothing for no picks", async () => {
    expect(await sendPicks(deps, [])).toEqual([]);
    expect(promoted).toEqual([]);
  });
});
