import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createForgeClient } from "../../src/forge/client.ts";
import type { ErrorReason } from "../../src/project-page/error-reasons.ts";
import { findOpenRepair, repairAndWake, type RepairDependencies, type RepairRequest } from "../../src/project-page/repair-issue.ts";
import { addProjectRoutine } from "../../src/routines/manage-routines.ts";
import { createTokenBox } from "../../src/routines/token-box.ts";
import type { WakeDependencies } from "../../src/routines/wake-issue.ts";
import { createFakeProviders, createFakeRoutinesApi, type FakeRoutinesApi } from "../routines/fake-routines-api.ts";
import { TEST_FORGE_API } from "../support/fake-forge-routes.ts";
import { createMemoryForge, type MemoryForge } from "../support/memory-forge.ts";
import { createTestContext, type TestContext } from "../support/test-context.ts";
import { watchRepositories } from "../support/watch-repositories.ts";

const FULL_NAME = "example-org/alpha-app";
const SECRET = "fictional-routine-token-secret-0003";
const CI: ErrorReason = {
  reason: "ci_failed",
  run: { kind: "run", result: "failed", url: "https://forge.example.test/runs/7", at: "2026-11-24T10:00:00Z", pullRequest: null },
};

describe("repairAndWake", () => {
  let context: TestContext;
  let forge: MemoryForge;
  let api: FakeRoutinesApi;
  let wake: WakeDependencies;
  let wakeBuilds: number;
  let deps: RepairDependencies;
  const request: RepairRequest = { repository: { key: FULL_NAME, fullName: FULL_NAME }, reasons: [CI], requestedByName: "ada@example.test" };

  beforeEach(async () => {
    context = await createTestContext();
    await watchRepositories(context.db, [FULL_NAME]);
    forge = createMemoryForge(FULL_NAME);
    api = createFakeRoutinesApi();
    wake = { db: context.db, clock: context.clock, providers: createFakeProviders(api), box: createTokenBox(SECRET) };
    const added = await addProjectRoutine(
      { db: context.db, clock: context.clock, box: wake.box, providers: wake.providers },
      { repositoryKey: FULL_NAME, name: "Cockpit issues", kind: "", provider: "claude-code", settings: { triggerId: "trig_alpha" }, token: "fictional-routine-token-8k2m", enabled: true },
    );
    if (!added.ok) throw new Error(`addProjectRoutine: ${added.error}`);
    wakeBuilds = 0;
    deps = {
      client: createForgeClient({ token: "test-token", baseUrl: TEST_FORGE_API, fetch: forge.fetch }),
      getWake: () => {
        wakeBuilds += 1;
        return Promise.resolve(wake);
      },
    };
  });

  afterEach(async () => {
    await context.database.close();
  });

  it("creates one cockpit repair issue, then fires the project's routines once", async () => {
    const result = await repairAndWake(deps, request);

    expect(result).toEqual({
      ok: true,
      value: {
        repair: { number: 1, url: forge.issueUrl(1), title: "COCKPIT command: repair the project (CI failed)", alreadyAsked: false },
        wake: { sent: 1, failed: 0, queued: 0, noRoutine: false },
      },
    });
    expect(forge.issues).toHaveLength(1);
    expect(forge.issues[0]?.labels).toEqual(["cockpit"]);
    expect(forge.issues[0]?.body).toContain('<!-- cockpit-repair: {"reasons":["ci_failed"]} -->');
    // The issue exists before the fire: the fire names it.
    expect(api.calls).toHaveLength(1);
    expect(api.calls[0]?.text).toBe(`COCKPIT command: https://github.com/${FULL_NAME}/issues/1`);
  });

  it("returns the open repair on a second press, creates nothing and fires nothing", async () => {
    await repairAndWake(deps, request);
    const again = await repairAndWake(deps, { ...request, reasons: [{ reason: "unhealthy", firing: ["High error rate"] }] });

    expect(again).toEqual({ ok: true, value: { repair: { number: 1, url: forge.issueUrl(1), title: "COCKPIT command: repair the project (CI failed)", alreadyAsked: true }, wake: null } });
    expect(forge.issues).toHaveLength(1);
    expect(api.calls).toHaveLength(1);
    expect(wakeBuilds).toBe(1);
  });

  it("two presses at once create one issue", async () => {
    const [first, second] = await Promise.all([repairAndWake(deps, request), repairAndWake(deps, request)]);

    expect(forge.issues).toHaveLength(1);
    expect([first, second].map((result) => (result.ok ? result.value.repair.alreadyAsked : null)).sort()).toEqual([false, true]);
  });

  it("creates a new issue once the first is closed (the project acted)", async () => {
    await repairAndWake(deps, request);
    forge.close(1);
    const again = await repairAndWake(deps, request);

    expect(again).toMatchObject({ ok: true, value: { repair: { number: 2, alreadyAsked: false }, wake: { sent: 1 } } });
    expect(forge.issues).toHaveLength(2);
    expect(api.calls).toHaveLength(2);
  });

  it("adopts an issue whose creation answer was lost, and fires for it", async () => {
    forge.createFailures.push({ status: 504, created: true });
    const result = await repairAndWake(deps, request);

    expect(result).toMatchObject({ ok: true, value: { repair: { number: 1, alreadyAsked: false }, wake: { sent: 1 } } });
    expect(forge.issues).toHaveLength(1);
  });

  it("refuses a project that is not broken, without the forge", async () => {
    expect(await repairAndWake(deps, { ...request, reasons: [] })).toEqual({ ok: false, error: "repair.not_broken" });
    expect(forge.calls).toEqual([]);
  });

  it("refuses a project without the cockpit label before any issue exists", async () => {
    forge.labels.clear();

    expect(await repairAndWake(deps, request)).toEqual({ ok: false, error: "repair.label_missing" });
    expect(forge.calls.filter((call) => call.method === "POST")).toEqual([]);
    expect(api.calls).toEqual([]);
  });

  it("maps a refused creation to the forge's word and fires nothing", async () => {
    forge.createFailures.push({ status: 403 });

    expect(await repairAndWake(deps, request)).toEqual({ ok: false, error: "repair.forge_refused" });
    expect(api.calls).toEqual([]);
  });

  it("refuses without a forge token", async () => {
    expect(await repairAndWake({ ...deps, client: null }, request)).toEqual({ ok: false, error: "repair.forge_not_configured" });
  });

  it("creates the issue and answers no wake where routines cannot be fired", async () => {
    const result = await repairAndWake({ ...deps, getWake: () => Promise.resolve(null) }, request);

    expect(result).toMatchObject({ ok: true, value: { repair: { number: 1, alreadyAsked: false }, wake: null } });
    expect(api.calls).toEqual([]);
  });
});

describe("findOpenRepair", () => {
  const base = { title: "t", url: "https://forge.example.test/i", createdAt: "2026-11-30T00:00:00Z", closedAt: null };
  it("takes the first open issue with a repair marker, never a closed one or another kind", () => {
    expect(
      findOpenRepair([
        { ...base, number: 4, state: "open", body: '<!-- cockpit-promote: {"roadmap":"later","item":null} -->' },
        { ...base, number: 3, state: "closed", body: '<!-- cockpit-repair: {"reasons":["ci_failed"]} -->' },
        { ...base, number: 2, state: "open", body: '<!-- cockpit-repair: {"reasons":["unhealthy"]} -->' },
      ]),
    ).toEqual({ number: 2, url: base.url, title: "t" });
    expect(findOpenRepair([])).toBeNull();
  });
});

describe("the project page's repair action", () => {
  const source = readFileSync(new URL("../../app/(app)/projects/[owner]/[name]/actions.ts", import.meta.url), "utf8");

  it("files through repairAndWake, computes the reasons on the server and keeps no copy of the steps", () => {
    expect(source).toContain("await repairAndWake(");
    expect(source).toContain("buildErrorReasons(");
    expect(source).not.toMatch(/\bfileRepairIssue\(/);
    expect(source).not.toMatch(/\bwakeAfterIssue\b/);
    expect(source).not.toMatch(/formData\.get\("reasons"\)/);
  });
});
