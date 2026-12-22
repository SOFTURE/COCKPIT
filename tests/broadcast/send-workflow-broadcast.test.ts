// WD-1: a workflow broadcast dispatches the picked workflow once per project, never creates an issue nor fires a
// routine, and never dispatches twice by itself after a lost answer.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { claimSend, findBroadcast, findSends } from "../../modules/projects/broadcasts.ts";
import { deleteRepository, insertRepository } from "../../modules/projects/queries.ts";
import { retryBroadcastSend, sendBroadcast, STALE_SEND_MS, type SendBroadcastInput } from "../../src/broadcast/send-broadcast.ts";
import { createForgeClient } from "../../src/forge/client.ts";
import { addProjectRoutine } from "../../src/routines/manage-routines.ts";
import { createTokenBox } from "../../src/routines/token-box.ts";
import { createFakeProviders, createFakeRoutinesApi, type FakeRoutinesApi } from "../routines/fake-routines-api.ts";
import { TEST_FORGE_API } from "../support/fake-forge-routes.ts";
import { createMemoryForges, type MemoryForges } from "../support/memory-forge.ts";
import { createTestContext, TEST_START, type TestContext } from "../support/test-context.ts";

const PROJECTS = ["example-org/alpha-app", "example-org/beta-app"] as const;
const [ALPHA, BETA] = PROJECTS;
const BROADCAST_ID = "4e8a6f5b-7a9d-4ebf-8b3c-5d6e7f8091a2";
/** An admin retries a workflow run's send; its sender (`sentBy` below) without admin does not (#318). */
const ADMIN = { userId: "user-3", isAdmin: true } as const;
const SENDER = { userId: "user-1", isAdmin: false } as const;
const WORKFLOW = { path: ".github/workflows/quality.yml", inputs: { scope: "all" } };

describe("sendBroadcast of a workflow", () => {
  let context: TestContext;
  let forges: MemoryForges;
  let api: FakeRoutinesApi;
  let input: SendBroadcastInput;

  async function sendsByProject() {
    const sends = await findSends(context.db, BROADCAST_ID);
    expect(sends.ok).toBe(true);
    return Object.fromEntries((sends.ok ? sends.value : []).map((send) => [send.repositoryKey, send]));
  }

  function dispatchCount(fullName: string): number {
    return forges.get(fullName).dispatches.length;
  }

  beforeEach(async () => {
    context = await createTestContext();
    forges = createMemoryForges(PROJECTS, () => context.clock.now());
    api = createFakeRoutinesApi();
    const wake = { db: context.db, clock: context.clock, providers: createFakeProviders(api), box: createTokenBox("fictional-routine-token-secret-0004") };
    for (const fullName of PROJECTS) {
      await insertRepository(context.db, { key: fullName, fullName, defaultBranch: fullName === BETA ? "trunk" : "main", hasState: true, missingPermissions: [], checkedAt: TEST_START });
      const added = await addProjectRoutine(
        { db: context.db, clock: context.clock, box: wake.box, providers: wake.providers },
        { repositoryKey: fullName, name: "Cockpit issues", kind: "", provider: "claude-code", settings: { triggerId: "trig_alpha" }, token: "fictional-routine-token-9q3w", enabled: true },
      );
      if (!added.ok) throw new Error(`addProjectRoutine: ${added.error}`);
    }
    input = {
      db: context.db,
      client: createForgeClient({ token: "test-token", baseUrl: TEST_FORGE_API, fetch: forges.fetch }),
      clock: context.clock,
      id: BROADCAST_ID,
      title: "Weekly quality review",
      kind: "workflow",
      workflow: WORKFLOW,
      repositoryKeys: [...PROJECTS],
      sentBy: "user-1",
      sentByName: "Ada Example",
      origin: "panel",
      originClient: null,
      isSenderAdmin: true,
      wake,
    };
  });

  afterEach(async () => {
    await context.database.close();
  });

  it("dispatches once in each project on its default branch, with the inputs, and records the run", async () => {
    expect(await sendBroadcast(input)).toEqual({ ok: true, value: { id: BROADCAST_ID } });

    expect(forges.get(ALPHA).dispatches).toEqual([{ workflow: "quality.yml", ref: "main", inputs: { scope: "all" }, runId: 900 }]);
    expect(forges.get(BETA).dispatches).toEqual([{ workflow: "quality.yml", ref: "trunk", inputs: { scope: "all" }, runId: 900 }]);
    const sends = await sendsByProject();
    expect(sends[ALPHA]).toMatchObject({
      status: "dispatched",
      dispatchRef: "main",
      runId: 900,
      runUrl: `https://forge.example.test/${ALPHA}/actions/runs/900`,
      issueNumber: null,
      failure: null,
    });
    expect(sends[BETA]).toMatchObject({ status: "dispatched", dispatchRef: "trunk" });
    const broadcast = await findBroadcast(context.db, BROADCAST_ID);
    expect(broadcast.ok && broadcast.value).toMatchObject({ kind: "workflow", workflow: WORKFLOW, title: "Weekly quality review" });
  });

  it.each([
    ["a sender who is not an admin", false],
    ["a caller that does not say", undefined],
  ])("refuses a workflow from %s (#318): nothing stored, nothing dispatched", async (_who, isSenderAdmin) => {
    expect(await sendBroadcast({ ...input, isSenderAdmin })).toEqual({ ok: false, error: "broadcast.workflow_admin_only" });

    expect(dispatchCount(ALPHA)).toBe(0);
    expect(dispatchCount(BETA)).toBe(0);
    expect(await findBroadcast(context.db, BROADCAST_ID)).toEqual({ ok: true, value: null });
    expect(await sendsByProject()).toEqual({});
  });

  it("refuses a stored run's id sent again by someone else, or as another kind: nothing new is claimed or dispatched", async () => {
    expect(await sendBroadcast({ ...input, repositoryKeys: [ALPHA] })).toEqual({ ok: true, value: { id: BROADCAST_ID } });
    const { client, clock, db } = input;
    const message = { db, client, clock, wake: null, id: BROADCAST_ID, title: "Hello", body: "A message.", repositoryKeys: [BETA], sentByName: "Bo Example", origin: "panel", originClient: null } as const;

    expect(await sendBroadcast({ ...message, sentBy: "user-2" })).toEqual({ ok: false, error: "broadcast.id_taken" });
    expect(await sendBroadcast({ ...message, sentBy: "user-1" })).toEqual({ ok: false, error: "broadcast.id_taken" });
    expect(await sendBroadcast({ ...input, repositoryKeys: [BETA], sentBy: "user-3" })).toEqual({ ok: false, error: "broadcast.id_taken" });

    expect(dispatchCount(ALPHA)).toBe(1);
    expect(dispatchCount(BETA)).toBe(0);
    expect(Object.keys(await sendsByProject())).toEqual([ALPHA]);
  });

  it("still sends a message broadcast from a member who is not an admin (#318)", async () => {
    const message: SendBroadcastInput = {
      db: input.db,
      client: input.client,
      clock: input.clock,
      wake: null,
      id: BROADCAST_ID,
      title: "Please review the queue",
      kind: "issue",
      body: "Please review the queue.",
      repositoryKeys: [ALPHA],
      sentBy: "user-2",
      sentByName: "Teammate Example",
      origin: "panel",
      originClient: null,
    };
    expect(await sendBroadcast(message)).toEqual({ ok: true, value: { id: BROADCAST_ID } });

    expect(forges.get(ALPHA).issues).toHaveLength(1);
    expect(dispatchCount(ALPHA)).toBe(0);
  });

  it("sends a project only the inputs its own workflow file declares (WD-2)", async () => {
    input = { ...input, kind: "workflow", workflow: { path: WORKFLOW.path, inputs: { scope: "all", dry_run: "true" } } };
    forges.get(ALPHA).files[WORKFLOW.path] = "on:\n  workflow_dispatch:\n    inputs:\n      scope: {}\n      dry_run: { type: boolean }\n";
    forges.get(BETA).files[WORKFLOW.path] = "on:\n  workflow_dispatch:\n    inputs:\n      scope: {}\n";

    await sendBroadcast(input);

    expect(forges.get(ALPHA).dispatches[0]?.inputs).toEqual({ scope: "all", dry_run: "true" });
    expect(forges.get(BETA).dispatches[0]?.inputs).toEqual({ scope: "all" });
  });

  it("creates no issue and fires no routine", async () => {
    await sendBroadcast(input);

    for (const fullName of PROJECTS) {
      expect(forges.get(fullName).issues).toHaveLength(0);
    }
    expect(api.calls).toHaveLength(0);
    expect(forges.calls.filter((call) => call.method !== "GET").every((call) => call.url.endsWith("/dispatches"))).toBe(true);
  });

  it("records a dispatch answered by a bare 204 without a run", async () => {
    forges.get(ALPHA).dispatchAnswer = "empty";

    await sendBroadcast(input);

    expect((await sendsByProject())[ALPHA]).toMatchObject({ status: "dispatched", runId: null, runUrl: null });
  });

  it("a resubmitted form, even twice at once, dispatches nothing more", async () => {
    await Promise.all([sendBroadcast(input), sendBroadcast(input)]);
    await sendBroadcast(input);

    expect(dispatchCount(ALPHA)).toBe(1);
    expect(dispatchCount(BETA)).toBe(1);
  });

  it("fails a 422 as workflow_rejected with its status, and a retry dispatches it once", async () => {
    forges.get(ALPHA).dispatchFailures.push({ status: 422 });

    await sendBroadcast(input);
    expect((await sendsByProject())[ALPHA]).toMatchObject({ status: "failed", failure: "workflow_rejected", failureStatus: 422 });
    expect(dispatchCount(ALPHA)).toBe(0);

    expect(await retryBroadcastSend({ db: context.db, client: input.client, clock: context.clock, wake: null, broadcastId: BROADCAST_ID, repositoryKey: ALPHA, actor: ADMIN })).toEqual({
      ok: true,
      value: "dispatched",
    });
    expect(dispatchCount(ALPHA)).toBe(1);
    expect((await sendsByProject())[ALPHA]).toMatchObject({ status: "dispatched", failure: null, failureStatus: null });
  });

  it("refuses a retry of a workflow run's send by a member without admin, even its sender, and dispatches nothing", async () => {
    forges.get(ALPHA).dispatchFailures.push({ status: 422 });
    await sendBroadcast(input);

    expect(await retryBroadcastSend({ db: context.db, client: input.client, clock: context.clock, wake: null, broadcastId: BROADCAST_ID, repositoryKey: ALPHA, actor: SENDER })).toEqual({
      ok: false,
      error: "broadcast.retry_not_allowed",
    });
    expect(dispatchCount(ALPHA)).toBe(0);
    expect((await sendsByProject())[ALPHA]).toMatchObject({ status: "failed", failure: "workflow_rejected" });
  });

  it("maps a missing workflow to forge_refused with HTTP 404", async () => {
    forges.get(BETA).workflows = [];

    await sendBroadcast(input);

    expect((await sendsByProject())[BETA]).toMatchObject({ status: "failed", failure: "forge_refused", failureStatus: 404 });
  });

  it("marks a dispatch whose answer was lost dispatch_unknown, and a resubmit leaves it alone", async () => {
    forges.get(ALPHA).dispatchFailures.push({ status: null });

    await sendBroadcast(input);
    expect((await sendsByProject())[ALPHA]).toMatchObject({ status: "failed", failure: "dispatch_unknown", failureStatus: null });
    expect(dispatchCount(ALPHA)).toBe(1);

    await sendBroadcast(input);
    expect(dispatchCount(ALPHA)).toBe(1);

    await retryBroadcastSend({ db: context.db, client: input.client, clock: context.clock, wake: null, broadcastId: BROADCAST_ID, repositoryKey: ALPHA, actor: ADMIN });
    expect(dispatchCount(ALPHA)).toBe(2);
  });

  it("marks a stale send dispatch_unknown instead of dispatching again by itself", async () => {
    // A request that claimed alpha's send and died, perhaps after its dispatch reached the forge.
    await sendBroadcast({ ...input, repositoryKeys: [BETA] });
    await claimSend(context.db, { broadcastId: BROADCAST_ID, repositoryKey: ALPHA, fullName: ALPHA, at: context.clock.now() });

    await sendBroadcast(input);
    expect((await sendsByProject())[ALPHA]).toMatchObject({ status: "creating" });

    context.clock.advance(STALE_SEND_MS + 1);
    await sendBroadcast(input);
    expect((await sendsByProject())[ALPHA]).toMatchObject({ status: "failed", failure: "dispatch_unknown" });
    expect(dispatchCount(ALPHA)).toBe(0);
  });

  it("refuses a retry of a dispatched send", async () => {
    await sendBroadcast(input);

    expect(await retryBroadcastSend({ db: context.db, client: input.client, clock: context.clock, wake: null, broadcastId: BROADCAST_ID, repositoryKey: ALPHA, actor: ADMIN })).toEqual({
      ok: false,
      error: "broadcast.send_already_sent",
    });
    expect(dispatchCount(ALPHA)).toBe(1);
  });

  it("refuses a path outside .github/workflows and more than 10 inputs", async () => {
    const workflowInput = (workflow: { path: string; inputs: Record<string, string> }): SendBroadcastInput => ({ ...input, kind: "workflow", workflow });
    expect(await sendBroadcast(workflowInput({ path: "scripts/run.sh", inputs: {} }))).toEqual({ ok: false, error: "broadcast.workflow_invalid" });
    const eleven = Object.fromEntries(Array.from({ length: 11 }, (_, index) => [`k${String(index)}`, "v"]));
    expect(await sendBroadcast(workflowInput({ path: WORKFLOW.path, inputs: eleven }))).toEqual({ ok: false, error: "broadcast.inputs_too_many" });
    expect(dispatchCount(ALPHA)).toBe(0);
  });

  it("refuses a retry in a project no longer watched and dispatches nothing", async () => {
    forges.get(ALPHA).dispatchFailures.push({ status: 422 });
    await sendBroadcast(input);
    const callsBefore = forges.calls.length;
    await deleteRepository(context.db, ALPHA);

    expect(await retryBroadcastSend({ db: context.db, client: input.client, clock: context.clock, wake: null, broadcastId: BROADCAST_ID, repositoryKey: ALPHA, actor: ADMIN })).toEqual({
      ok: false,
      error: "broadcast.retry_not_watched",
    });
    expect(forges.calls).toHaveLength(callsBefore);
    expect((await sendsByProject())[ALPHA]).toMatchObject({ status: "failed", failure: "workflow_rejected" });
  });
});
