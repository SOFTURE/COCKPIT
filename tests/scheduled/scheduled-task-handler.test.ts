// The two minute jobs do their work when the worker runs them: a due task is sent, a queued fire goes out.
import { runDueJobs } from "@softure-ai/jobs/testing";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { insertRepository } from "../../modules/projects/queries.ts";
import { claimFire, findFires, findRoutines, markFire } from "../../modules/projects/routines.ts";
import { createForgeClient } from "../../src/forge/client.ts";
import { createFireHandler } from "../../src/routines/fire-handler.ts";
import { FIRE_QUEUE } from "../../src/routines/fire-queue.ts";
import { addProjectRoutine } from "../../src/routines/manage-routines.ts";
import { createTokenBox } from "../../src/routines/token-box.ts";
import { createScheduledTask } from "../../src/scheduled/save-scheduled-task.ts";
import { createScheduledTaskHandler } from "../../src/scheduled/scheduled-task-handler.ts";
import { SCHEDULED_TASK_QUEUE } from "../../src/scheduled/scheduled-task-queue.ts";
import { createFakeProviders, createFakeRoutinesApi } from "../routines/fake-routines-api.ts";
import { TEST_FORGE_API } from "../support/fake-forge-routes.ts";
import { createMemoryForge } from "../support/memory-forge.ts";
import { createTestContext, TEST_START, type TestContext } from "../support/test-context.ts";

const KEY = "example-org/alpha-app";
const ZONE = "Europe/Warsaw";

describe("the minute jobs", () => {
  let context: TestContext;

  beforeEach(async () => {
    context = await createTestContext();
    await insertRepository(context.db, { key: KEY, fullName: KEY, defaultBranch: "main", hasState: true, missingPermissions: [], checkedAt: TEST_START });
  });

  afterEach(async () => {
    await context.database.close();
  });

  it("send a due scheduled task", async () => {
    const forge = createMemoryForge(KEY, () => context.clock.now());
    const client = createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch });
    const task = { id: "6c3f1d2a-8b4e-4c1a-9e7f-0a1b2c3d4e5f", title: "Check", prompt: "Run the review.", runAt: "2026-11-02T10:00", repositoryKeys: [KEY], createdBy: "user-1", createdByName: "Ada Example" };
    expect((await createScheduledTask({ db: context.db, clock: context.clock, timeZone: ZONE }, task)).ok).toBe(true);

    const handler = createScheduledTaskHandler(() => Promise.resolve({ db: context.db, client, clock: context.clock, wake: null, timeZone: ZONE }));
    expect(await runDueJobs(context, { handlers: { [SCHEDULED_TASK_QUEUE]: handler } })).toMatchObject({ succeeded: 1, failed: 0 });
    expect(forge.issues).toHaveLength(1);
  });

  it("send a queued fire whose time has come", async () => {
    const api = createFakeRoutinesApi();
    const wake = { db: context.db, clock: context.clock, providers: createFakeProviders(api), box: createTokenBox("fictional-routine-token-secret-0006") };
    await addProjectRoutine(wake, { repositoryKey: KEY, name: "Cockpit issues", kind: "", provider: "claude-code", settings: { triggerId: "trig_alpha" }, token: "fictional-routine-token-p4q7", enabled: true });
    const routines = await findRoutines(context.db);
    const [routine] = routines.ok ? routines.value : [];
    const at = context.clock.now();
    const claim = await claimFire(context.db, { repositoryKey: KEY, fullName: KEY, number: 4, url: `https://forge.example.test/${KEY}/issues/4`, title: "COCKPIT command" }, routine ?? null, at);
    if (!claim.ok || claim.value.kind !== "claimed") {
      throw new Error("the fire was not claimed");
    }
    await markFire(context.db, claim.value.fire.id, { status: "queued", httpStatus: 429, reason: "rate_limited", nextAttemptAt: at, sessionUrl: null, at });

    expect(await runDueJobs(context, { handlers: { [FIRE_QUEUE]: createFireHandler(() => Promise.resolve(wake)) } })).toMatchObject({ succeeded: 1, failed: 0 });
    expect(api.calls).toHaveLength(1);
    const fires = await findFires(context.db, [{ repositoryKey: KEY, issueNumber: 4 }]);
    expect(fires.ok && fires.value.map((fire) => fire.status)).toEqual(["sent"]);
  });
});
