// PL-2: the owner's moves through the server: a pick is checked against the stored state, lands last, is kept once;
// a move back removes it; a reorder of the shown picks keeps the hidden ones in place. BD-1: a pick dropped into a
// place in Next lands there in the same write; a refused pick stores nothing. A whole roadmap dragged into Next picks
// all its Backlog items into the place at once, or none of them.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { findPlanPicks } from "../../modules/projects/plan-picks.ts";
import { insertRepository } from "../../modules/projects/queries.ts";
import { recordRead } from "../../modules/projects/reads.ts";
import { movePlanItem, NOT_PICKABLE, pickPlanItems, reorderPlanItems } from "../../src/plan/move-plan-item.ts";
import type { PickRef } from "../../src/plan/plan-picks.ts";
import { createStateFixture } from "../support/state-fixture.ts";
import { createTestContext, TEST_START, type TestContext } from "../support/test-context.ts";

const ALPHA = "example-org/alpha-app";
const BETA = "example-org/beta-app";

function queued(slug: string, items: readonly [string, string][]) {
  return {
    slug, title: slug, status: "queued", path: `context/foundation/roadmaps/${slug}.md`, start_condition: null, done: 0, total: items.length,
    items: items.map(([id, status]) => ({ id, change_id: null, outcome: `outcome of ${id}`, status })),
  };
}

function ref(repositoryKey: string, roadmapSlug: string, itemId: string): PickRef {
  return { repositoryKey, roadmapSlug, itemId };
}

async function watchWithState(context: TestContext, key: string, state: unknown) {
  const added = await insertRepository(context.db, { key, fullName: key, defaultBranch: "main", hasState: true, missingPermissions: [], checkedAt: TEST_START });
  const read = await recordRead(context.db, { key, status: "ok", issuesStatus: "ok", state, issues: [], readAt: TEST_START });
  if (!added.ok || !read.ok) {
    throw new Error(`watchWithState: ${key} failed`);
  }
}

describe("movePlanItem", () => {
  let context: TestContext;
  const member = { memberId: "user-1", memberName: "Ada" };

  async function order(): Promise<string[]> {
    const picks = await findPlanPicks(context.db);
    return picks.ok ? picks.value.map((pick) => `${pick.repositoryKey}|${pick.itemId}`) : [];
  }

  beforeEach(async () => {
    context = await createTestContext();
    await watchWithState(context, ALPHA, createStateFixture({ active_roadmap: null, queued: [queued("alpha-v2", [["AV-1", "ready"], ["AV-2", "ready"], ["AV-3", "done"]])] }));
    await watchWithState(context, BETA, createStateFixture({ active_roadmap: null, queued: [queued("beta-v2", [["BE-1", "ready"]])] }));
  });

  afterEach(async () => {
    await context.database.close();
  });

  it("picks Backlog items of two projects, last each time, and records who and when", async () => {
    expect(await movePlanItem(context, { pick: ref(ALPHA, "alpha-v2", "AV-1"), to: "next", ...member })).toEqual({ ok: true, value: undefined });
    expect(await movePlanItem(context, { pick: ref(BETA, "beta-v2", "BE-1"), to: "next", ...member })).toEqual({ ok: true, value: undefined });
    expect(await order()).toEqual([`${ALPHA}|AV-1`, `${BETA}|BE-1`]);
    const picks = await findPlanPicks(context.db);
    expect(picks.ok ? picks.value[0] : null).toMatchObject({ pickedBy: "user-1", pickedByName: "Ada", pickedAt: TEST_START });
  });

  it("keeps one pick when the same item is moved to Next twice", async () => {
    await movePlanItem(context, { pick: ref(ALPHA, "alpha-v2", "AV-1"), to: "next", ...member });
    expect(await movePlanItem(context, { pick: ref(ALPHA, "alpha-v2", "AV-1"), to: "next", ...member })).toEqual({ ok: true, value: undefined });
    expect(await order()).toEqual([`${ALPHA}|AV-1`]);
  });

  it("refuses an item that is not in Backlog, and an unknown project or item, as a value", async () => {
    for (const target of [ref(ALPHA, "alpha-v2", "AV-3"), ref(ALPHA, "alpha-v2", "AV-9"), ref("example-org/gone-app", "v2", "GN-1")]) {
      expect(await movePlanItem(context, { pick: target, to: "next", ...member })).toEqual({ ok: false, error: NOT_PICKABLE });
    }
    expect(await order()).toEqual([]);
  });

  it("moves a pick back to Backlog; moving back one not picked is fine", async () => {
    await movePlanItem(context, { pick: ref(ALPHA, "alpha-v2", "AV-1"), to: "next", ...member });
    expect(await movePlanItem(context, { pick: ref(ALPHA, "alpha-v2", "AV-1"), to: "backlog", ...member })).toEqual({ ok: true, value: undefined });
    expect(await movePlanItem(context, { pick: ref(ALPHA, "alpha-v2", "AV-2"), to: "backlog", ...member })).toEqual({ ok: true, value: undefined });
    expect(await order()).toEqual([]);
  });

  it("puts a pick dropped into the second place of Next there, keeping a hidden pick's place", async () => {
    for (const target of [ref(ALPHA, "alpha-v2", "AV-1"), ref(BETA, "beta-v2", "BE-1")]) {
      await movePlanItem(context, { pick: target, to: "next", ...member });
    }
    // Filtered to alpha: Next shows AV-1 only; AV-2 is dropped before it.
    const dropped = await movePlanItem(context, { pick: ref(ALPHA, "alpha-v2", "AV-2"), to: "next", order: [ref(ALPHA, "alpha-v2", "AV-2"), ref(ALPHA, "alpha-v2", "AV-1")], ...member });
    expect(dropped).toEqual({ ok: true, value: undefined });
    expect(await order()).toEqual([`${ALPHA}|AV-2`, `${BETA}|BE-1`, `${ALPHA}|AV-1`]);
  });

  it("puts a pick dropped into the middle of an unfiltered Next there", async () => {
    for (const target of [ref(ALPHA, "alpha-v2", "AV-1"), ref(BETA, "beta-v2", "BE-1")]) {
      await movePlanItem(context, { pick: target, to: "next", ...member });
    }
    const order3 = [ref(ALPHA, "alpha-v2", "AV-1"), ref(ALPHA, "alpha-v2", "AV-2"), ref(BETA, "beta-v2", "BE-1")];
    expect(await movePlanItem(context, { pick: ref(ALPHA, "alpha-v2", "AV-2"), to: "next", order: order3, ...member })).toEqual({ ok: true, value: undefined });
    expect(await order()).toEqual([`${ALPHA}|AV-1`, `${ALPHA}|AV-2`, `${BETA}|BE-1`]);
  });

  it("stores nothing for a refused pick dropped into a place", async () => {
    await movePlanItem(context, { pick: ref(ALPHA, "alpha-v2", "AV-1"), to: "next", ...member });
    const refused = await movePlanItem(context, { pick: ref(ALPHA, "alpha-v2", "AV-3"), to: "next", order: [ref(ALPHA, "alpha-v2", "AV-3"), ref(ALPHA, "alpha-v2", "AV-1")], ...member });
    expect(refused).toEqual({ ok: false, error: NOT_PICKABLE });
    expect(await order()).toEqual([`${ALPHA}|AV-1`]);
  });

  it("reorders the shown picks and keeps a hidden one in its place", async () => {
    for (const target of [ref(ALPHA, "alpha-v2", "AV-1"), ref(BETA, "beta-v2", "BE-1"), ref(ALPHA, "alpha-v2", "AV-2")]) {
      await movePlanItem(context, { pick: target, to: "next", ...member });
    }
    // Filtered to alpha: AV-1, AV-2 shown; AV-2 moved first.
    expect(await reorderPlanItems(context, [ref(ALPHA, "alpha-v2", "AV-2"), ref(ALPHA, "alpha-v2", "AV-1")])).toEqual({ ok: true, value: undefined });
    expect(await order()).toEqual([`${ALPHA}|AV-2`, `${BETA}|BE-1`, `${ALPHA}|AV-1`]);
    await reorderPlanItems(context, [ref(BETA, "beta-v2", "BE-1"), ref(ALPHA, "alpha-v2", "AV-2"), ref(ALPHA, "alpha-v2", "AV-1")]);
    expect(await order()).toEqual([`${BETA}|BE-1`, `${ALPHA}|AV-2`, `${ALPHA}|AV-1`]);
  });

  it("picks a whole roadmap's Backlog items into a place in Next, in the roadmap's order, in one write", async () => {
    await movePlanItem(context, { pick: ref(BETA, "beta-v2", "BE-1"), to: "next", ...member });
    const picks = [ref(ALPHA, "alpha-v2", "AV-1"), ref(ALPHA, "alpha-v2", "AV-2")];
    const result = await pickPlanItems(context, { picks, order: [...picks, ref(BETA, "beta-v2", "BE-1")], ...member });
    expect(result).toEqual({ ok: true, value: undefined });
    expect(await order()).toEqual([`${ALPHA}|AV-1`, `${ALPHA}|AV-2`, `${BETA}|BE-1`]);
    const stored = await findPlanPicks(context.db);
    expect(stored.ok ? stored.value.map((pick) => pick.pickedByName) : []).toEqual(["Ada", "Ada", "Ada"]);
  });

  it("picks a whole roadmap last in Next without an order", async () => {
    await movePlanItem(context, { pick: ref(BETA, "beta-v2", "BE-1"), to: "next", ...member });
    expect(await pickPlanItems(context, { picks: [ref(ALPHA, "alpha-v2", "AV-1"), ref(ALPHA, "alpha-v2", "AV-2")], ...member })).toEqual({ ok: true, value: undefined });
    expect(await order()).toEqual([`${BETA}|BE-1`, `${ALPHA}|AV-1`, `${ALPHA}|AV-2`]);
  });

  it("stores none of a roadmap's picks when one of them is not in Backlog, and refuses an empty roadmap", async () => {
    const refused = await pickPlanItems(context, { picks: [ref(ALPHA, "alpha-v2", "AV-1"), ref(ALPHA, "alpha-v2", "AV-3")], ...member });
    expect(refused).toEqual({ ok: false, error: NOT_PICKABLE });
    expect(await pickPlanItems(context, { picks: [], ...member })).toEqual({ ok: false, error: NOT_PICKABLE });
    expect(await order()).toEqual([]);
  });
});
