import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { findBroadcasts } from "../../modules/projects/broadcasts.ts";
import { insertRepository } from "../../modules/projects/queries.ts";
import { findScheduledTask, type StoredScheduledTask } from "../../modules/projects/scheduled-tasks.ts";
import { createForgeClient } from "../../src/forge/client.ts";
import { removeScheduledTask } from "../../src/scheduled/delete-scheduled-task.ts";
import { setScheduledTaskPause } from "../../src/scheduled/pause-scheduled-task.ts";
import { runScheduledTaskNow, type ScheduledRunDependencies } from "../../src/scheduled/run-scheduled-task.ts";
import { createScheduledTask, editScheduledTask, type ScheduledTaskContext } from "../../src/scheduled/save-scheduled-task.ts";
import { canEditScheduledTask, canManageScheduledTask, type ScheduledTaskActor } from "../../src/scheduled/scheduled-task-access.ts";
import { TEST_FORGE_API } from "../support/fake-forge-routes.ts";
import { createMemoryForges, type MemoryForges } from "../support/memory-forge.ts";
import { createTestContext, TEST_START, type TestContext } from "../support/test-context.ts";

const ZONE = "Europe/Warsaw";
const TASK_ID = "8e5f3b4c-0d6a-4e3c-9a91-2c3d4e5f6071";
const ALPHA = "example-org/alpha-app";
const CREATOR: ScheduledTaskActor = { userId: "user-1", isAdmin: false };
const MEMBER: ScheduledTaskActor = { userId: "user-2", isAdmin: false };
const ADMIN: ScheduledTaskActor = { userId: "user-3", isAdmin: true };
const ORIGINAL = { title: "Check code quality", prompt: "Run the quality review.", runAt: "2026-11-09T08:00", repositoryKeys: [ALPHA] };
const CHANGED = { title: "Something else", prompt: "Close every open issue.", runAt: "2026-11-10T08:00", repositoryKeys: [ALPHA] };

describe("who may act on a scheduled task", () => {
  it("lets only the creator edit, and the creator or an admin manage", () => {
    const task = { createdBy: "user-1" };
    expect([CREATOR, MEMBER, ADMIN].map((actor) => canEditScheduledTask(actor, task))).toEqual([true, false, false]);
    expect([CREATOR, MEMBER, ADMIN].map((actor) => canManageScheduledTask(actor, task))).toEqual([true, false, true]);
  });
});

describe("scheduled task actions by a member who did not create the task", () => {
  let context: TestContext;
  let forges: MemoryForges;
  let scheduled: ScheduledTaskContext;
  let deps: ScheduledRunDependencies;

  async function storedTask(): Promise<StoredScheduledTask | null> {
    const task = await findScheduledTask(context.db, TASK_ID);
    if (!task.ok) {
      throw new Error("storedTask: reading failed");
    }
    return task.value;
  }

  async function broadcastCount(): Promise<number> {
    const all = await findBroadcasts(context.db);
    if (!all.ok) {
      throw new Error("broadcastCount: reading failed");
    }
    return all.value.length;
  }

  beforeEach(async () => {
    context = await createTestContext();
    forges = createMemoryForges([ALPHA], () => context.clock.now());
    await insertRepository(context.db, { key: ALPHA, fullName: ALPHA, defaultBranch: "main", hasState: true, missingPermissions: [], checkedAt: TEST_START });
    scheduled = { db: context.db, clock: context.clock, timeZone: ZONE };
    deps = {
      db: context.db,
      client: createForgeClient({ token: "test-token", baseUrl: TEST_FORGE_API, fetch: forges.fetch }),
      clock: context.clock,
      wake: null,
      timeZone: ZONE,
    };
    const saved = await createScheduledTask(scheduled, { id: TASK_ID, ...ORIGINAL, createdBy: CREATOR.userId, createdByName: "Ada Example" });
    if (!saved.ok) {
      throw new Error(`schedule: ${saved.error}`);
    }
  });

  afterEach(async () => {
    await context.database.close();
  });

  it.each([
    ["a member", MEMBER],
    ["an admin", ADMIN],
  ] as const)("refuses an edit by %s and keeps the creator's text", async (_who, actor) => {
    expect(await editScheduledTask(scheduled, TASK_ID, CHANGED, actor)).toEqual({ ok: false, error: "scheduled.not_allowed" });
    expect(await storedTask()).toMatchObject({ title: ORIGINAL.title, prompt: ORIGINAL.prompt, runAt: new Date("2026-11-09T07:00:00Z") });
  });

  it("lets the creator edit their own task", async () => {
    expect(await editScheduledTask(scheduled, TASK_ID, CHANGED, CREATOR)).toEqual({ ok: true, value: undefined });
    expect(await storedTask()).toMatchObject({ title: CHANGED.title, prompt: CHANGED.prompt });
  });

  it("refuses a member's delete, pause and run now, and changes and sends nothing", async () => {
    expect(await removeScheduledTask(context.db, TASK_ID, MEMBER)).toEqual({ ok: false, error: "scheduled.not_allowed" });
    expect(await setScheduledTaskPause(scheduled, TASK_ID, true, MEMBER)).toEqual({ ok: false, error: "scheduled.not_allowed" });
    expect(await runScheduledTaskNow(deps, TASK_ID, MEMBER)).toEqual({ ok: false, error: "scheduled.not_allowed" });

    expect(await storedTask()).toMatchObject({ status: "scheduled", paused: false, broadcastId: null });
    expect(await broadcastCount()).toBe(0);
    expect(forges.get(ALPHA).issues).toHaveLength(0);
  });

  it("lets an admin pause, run now and delete the task, still sent under its creator", async () => {
    expect(await setScheduledTaskPause(scheduled, TASK_ID, true, ADMIN)).toEqual({ ok: true, value: undefined });
    expect(await setScheduledTaskPause(scheduled, TASK_ID, false, ADMIN)).toEqual({ ok: true, value: undefined });

    const ran = await runScheduledTaskNow(deps, TASK_ID, ADMIN);
    expect(ran.ok && ran.value.kind).toBe("sent");
    const all = await findBroadcasts(context.db);
    expect(all.ok && all.value.map((broadcast) => [broadcast.sentBy, broadcast.sentByName])).toEqual([[CREATOR.userId, "Ada Example"]]);

    expect(await removeScheduledTask(context.db, TASK_ID, ADMIN)).toEqual({ ok: true, value: true });
    expect(await storedTask()).toBeNull();
  });

  it("answers an unknown task the same way whoever asks", async () => {
    const unknown = "9f6a4c5d-1e7b-4f4d-8ba2-3d4e5f607182";
    expect(await removeScheduledTask(context.db, unknown, MEMBER)).toEqual({ ok: true, value: false });
    expect(await setScheduledTaskPause(scheduled, unknown, true, MEMBER)).toEqual({ ok: false, error: "scheduled.not_found" });
    expect(await runScheduledTaskNow(deps, unknown, MEMBER)).toEqual({ ok: false, error: "scheduled.not_found" });
  });
});
