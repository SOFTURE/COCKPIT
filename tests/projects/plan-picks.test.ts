import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { deletePlanPick, deletePlanPicks, findPlanPicks, insertPlanPick, reorderPlanPicks, type PlanPickRef } from "../../modules/projects/plan-picks.ts";
import { insertRepository, deleteRepository } from "../../modules/projects/queries.ts";
import { createTestContext, TEST_START, type TestContext } from "../support/test-context.ts";

const ALPHA = "example-org/alpha-app";
const BETA = "example-org/beta-app";

function ref(repositoryKey: string, itemId: string, roadmapSlug = "v2"): PlanPickRef {
  return { repositoryKey, roadmapSlug, itemId };
}

async function watch(context: TestContext, fullName: string) {
  const added = await insertRepository(context.db, { key: fullName, fullName, defaultBranch: "main", hasState: true, missingPermissions: [], checkedAt: TEST_START });
  if (!added.ok) {
    throw new Error(`watch: adding ${fullName} failed (${added.error})`);
  }
}

async function pick(context: TestContext, target: PlanPickRef) {
  return insertPlanPick(context.db, { ...target, pickedBy: "user-1", pickedByName: "Ada", pickedAt: TEST_START });
}

async function listOrder(context: TestContext): Promise<string[]> {
  const listed = await findPlanPicks(context.db);
  if (!listed.ok) {
    throw new Error(`listOrder: ${listed.error}`);
  }
  return listed.value.map((row) => `${row.repositoryKey}|${row.roadmapSlug}|${row.itemId}`);
}

describe("plan picks", () => {
  let context: TestContext;

  beforeEach(async () => {
    context = await createTestContext();
    await watch(context, ALPHA);
    await watch(context, BETA);
  });

  afterEach(async () => {
    await context.database.close();
  });

  it("starts empty", async () => {
    expect(await findPlanPicks(context.db)).toEqual({ ok: true, value: [] });
  });

  it("puts each pick last and keeps who picked it and when", async () => {
    expect(await pick(context, ref(ALPHA, "AV-1"))).toEqual({ ok: true, value: true });
    expect(await pick(context, ref(BETA, "BV-1"))).toEqual({ ok: true, value: true });
    const listed = await findPlanPicks(context.db);
    expect(listed).toEqual({
      ok: true,
      value: [
        { repositoryKey: ALPHA, roadmapSlug: "v2", itemId: "AV-1", position: 0, pickedBy: "user-1", pickedByName: "Ada", pickedAt: TEST_START },
        { repositoryKey: BETA, roadmapSlug: "v2", itemId: "BV-1", position: 1, pickedBy: "user-1", pickedByName: "Ada", pickedAt: TEST_START },
      ],
    });
  });

  it("keeps one row when the same item is picked twice", async () => {
    await pick(context, ref(ALPHA, "AV-1"));
    expect(await pick(context, ref(ALPHA, "AV-1"))).toEqual({ ok: true, value: false });
    expect(await listOrder(context)).toEqual([`${ALPHA}|v2|AV-1`]);
  });

  it("tells the same item ID on another roadmap apart", async () => {
    await pick(context, ref(ALPHA, "AV-1"));
    expect(await pick(context, ref(ALPHA, "AV-1", "later"))).toEqual({ ok: true, value: true });
    expect(await listOrder(context)).toEqual([`${ALPHA}|v2|AV-1`, `${ALPHA}|later|AV-1`]);
  });

  it("unpicks an item; unpicking one not picked is a no-op", async () => {
    await pick(context, ref(ALPHA, "AV-1"));
    await pick(context, ref(ALPHA, "AV-2"));
    expect(await deletePlanPick(context.db, ref(ALPHA, "AV-1"))).toEqual({ ok: true, value: true });
    expect(await deletePlanPick(context.db, ref(ALPHA, "AV-1"))).toEqual({ ok: true, value: false });
    expect(await listOrder(context)).toEqual([`${ALPHA}|v2|AV-2`]);
  });

  describe("reorder", () => {
    beforeEach(async () => {
      await pick(context, ref(ALPHA, "AV-1"));
      await pick(context, ref(ALPHA, "AV-2"));
      await pick(context, ref(BETA, "BV-1"));
    });

    it("moves the last pick first", async () => {
      expect(await reorderPlanPicks(context.db, [ref(BETA, "BV-1"), ref(ALPHA, "AV-1"), ref(ALPHA, "AV-2")])).toEqual({ ok: true, value: undefined });
      expect(await listOrder(context)).toEqual([`${BETA}|v2|BV-1`, `${ALPHA}|v2|AV-1`, `${ALPHA}|v2|AV-2`]);
    });

    it("moves the first pick last", async () => {
      await reorderPlanPicks(context.db, [ref(ALPHA, "AV-2"), ref(BETA, "BV-1"), ref(ALPHA, "AV-1")]);
      expect(await listOrder(context)).toEqual([`${ALPHA}|v2|AV-2`, `${BETA}|v2|BV-1`, `${ALPHA}|v2|AV-1`]);
    });

    it("keeps the order when nothing moved", async () => {
      await reorderPlanPicks(context.db, [ref(ALPHA, "AV-1"), ref(ALPHA, "AV-2"), ref(BETA, "BV-1")]);
      expect(await listOrder(context)).toEqual([`${ALPHA}|v2|AV-1`, `${ALPHA}|v2|AV-2`, `${BETA}|v2|BV-1`]);
    });

    it("ignores an item that is not picked and adds no row for it", async () => {
      await reorderPlanPicks(context.db, [ref(BETA, "BV-9"), ref(BETA, "BV-1"), ref(ALPHA, "AV-1"), ref(ALPHA, "AV-2")]);
      expect(await listOrder(context)).toEqual([`${BETA}|v2|BV-1`, `${ALPHA}|v2|AV-1`, `${ALPHA}|v2|AV-2`]);
    });

    it("puts a new pick after the reordered ones", async () => {
      await reorderPlanPicks(context.db, [ref(BETA, "BV-1"), ref(ALPHA, "AV-1"), ref(ALPHA, "AV-2")]);
      await pick(context, ref(BETA, "BV-2"));
      expect(await listOrder(context)).toEqual([`${BETA}|v2|BV-1`, `${ALPHA}|v2|AV-1`, `${ALPHA}|v2|AV-2`, `${BETA}|v2|BV-2`]);
    });
  });

  it("removes several stale picks at once and leaves the others", async () => {
    await pick(context, ref(ALPHA, "AV-1"));
    await pick(context, ref(ALPHA, "AV-2"));
    await pick(context, ref(BETA, "BV-1"));
    expect(await deletePlanPicks(context.db, [])).toEqual({ ok: true, value: 0 });
    expect(await deletePlanPicks(context.db, [ref(ALPHA, "AV-1"), ref(BETA, "BV-1"), ref(BETA, "BV-9")])).toEqual({ ok: true, value: 2 });
    expect(await listOrder(context)).toEqual([`${ALPHA}|v2|AV-2`]);
  });

  it("drops a project's picks when it is no longer watched", async () => {
    await pick(context, ref(ALPHA, "AV-1"));
    await pick(context, ref(BETA, "BV-1"));
    await deleteRepository(context.db, ALPHA);
    expect(await listOrder(context)).toEqual([`${BETA}|v2|BV-1`]);
  });

  it("refuses a pick of a project that is not watched, as a value", async () => {
    const result = await pick(context, ref("example-org/gone-app", "GN-1"));
    expect(result.ok).toBe(false);
    expect(await listOrder(context)).toEqual([]);
  });
});
