import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createForgeClient } from "../../src/forge/client.ts";
import type { RoadmapView, RoadmapViewItem } from "../../src/roadmap/build-roadmap-view.ts";
import type { LoadedRoadmapView } from "../../src/roadmap/load-roadmap-view.ts";
import { promoteAndWake, type PromoteAndWakeDependencies, type PromoteAndWakeRequest } from "../../src/roadmap/promote-and-wake.ts";
import { addProjectRoutine } from "../../src/routines/manage-routines.ts";
import { createTokenBox } from "../../src/routines/token-box.ts";
import type { WakeDependencies } from "../../src/routines/wake-issue.ts";
import { createFakeProviders, createFakeRoutinesApi, type FakeRoutinesApi } from "../routines/fake-routines-api.ts";
import { TEST_FORGE_API } from "../support/fake-forge-routes.ts";
import { createMemoryForge, type MemoryForge } from "../support/memory-forge.ts";
import { createTestContext, type TestContext } from "../support/test-context.ts";
import { watchRepositories } from "../support/watch-repositories.ts";

const FULL_NAME = "example-org/alpha-app";
const SECRET = "fictional-routine-token-secret-0002";

function item(id: string, status: string, group: RoadmapViewItem["group"], title: string): RoadmapViewItem {
  return { id, title, outcome: `${title} works`, status, group, statusDetail: null, prerequisites: [], size: "S", changeId: null, mode: null, ownerStep: null, facts: [], fields: [] };
}

function laterView(overrides: Partial<RoadmapView> = {}): RoadmapView {
  return {
    kind: "queued",
    slug: "later",
    path: "context/foundation/roadmaps/roadmap-later.md",
    title: "Roadmap later",
    heading: null,
    status: "waiting",
    version: "1",
    updated: "2026-11-25",
    startCondition: null,
    done: 1,
    total: 5,
    orders: [],
    items: [
      item("LT-1", "ready", "ready", "Customer quotes"),
      item("LT-2", "done", "done", "Old work"),
      item("LT-3", "carried (to roadmap.md AL-9, #4)", "other", "Moved away"),
      item("LT-4", "dropped (2026-11-20)", "other", "Not needed"),
      item("LT-5", "proposed", "ready", "Profile links"),
    ],
    checks: [],
    goal: null,
    fallback: null,
    ...overrides,
  };
}

describe("promoteAndWake", () => {
  let context: TestContext;
  let forge: MemoryForge;
  let api: FakeRoutinesApi;
  let wake: WakeDependencies;
  let view: RoadmapView;
  let wakeBuilds: number;
  let deps: PromoteAndWakeDependencies;
  const request: PromoteAndWakeRequest = { repository: { key: FULL_NAME, fullName: FULL_NAME }, slug: "later", itemId: null, requestedByName: "ada@example.test" };

  beforeEach(async () => {
    context = await createTestContext();
    await watchRepositories(context.db, [FULL_NAME]);
    forge = createMemoryForge(FULL_NAME);
    api = createFakeRoutinesApi();
    wake = { db: context.db, clock: context.clock, providers: createFakeProviders(api), box: createTokenBox(SECRET) };
    const added = await addProjectRoutine(
      { db: context.db, clock: context.clock, box: wake.box, providers: wake.providers },
      { repositoryKey: FULL_NAME, name: "Cockpit issues", kind: "", provider: "claude-code", settings: { triggerId: "trig_alpha" }, token: "fictional-routine-token-7h6g", enabled: true },
    );
    if (!added.ok) throw new Error(`addProjectRoutine: ${added.error}`);
    view = laterView();
    wakeBuilds = 0;
    deps = {
      client: createForgeClient({ token: "test-token", baseUrl: TEST_FORGE_API, fetch: forge.fetch }),
      readRoadmap: (key, slug): Promise<LoadedRoadmapView | null> =>
        Promise.resolve(key === FULL_NAME && slug === "later" ? { view, fileLink: "https://forge.example.test/later.md", promotions: [] } : null),
      getWake: () => {
        wakeBuilds += 1;
        return Promise.resolve(wake);
      },
    };
  });

  afterEach(async () => {
    await context.database.close();
  });

  it("promotes a queued roadmap as one cockpit issue and fires the project's routines once", async () => {
    const result = await promoteAndWake(deps, request);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.promotion).toEqual({
      issueNumber: 1,
      issueUrl: forge.issueUrl(1),
      issueTitle: "COCKPIT command: promote the whole later roadmap to work",
      alreadyPromoted: false,
    });
    expect(result.value.wake).toEqual({ sent: 1, failed: 0, queued: 0, noRoutine: false });
    expect(result.value.loaded.view.slug).toBe("later");
    expect(forge.issues).toHaveLength(1);
    expect(forge.issues[0]?.labels).toEqual(["cockpit"]);
    expect(api.calls).toHaveLength(1);
    expect(api.calls[0]?.text).toBe(`COCKPIT command: https://github.com/${FULL_NAME}/issues/1`);
  });

  it("returns the open issue of a repeated promotion as already promoted, and fires nothing", async () => {
    await promoteAndWake(deps, { ...request, itemId: "LT-1" });
    const again = await promoteAndWake(deps, { ...request, itemId: "LT-1" });

    expect(again).toMatchObject({ ok: true, value: { promotion: { issueNumber: 1, alreadyPromoted: true }, wake: null } });
    expect(forge.issues).toHaveLength(1);
    expect(api.calls).toHaveLength(1);
    expect(wakeBuilds).toBe(1);
  });

  it.each(["LT-2", "LT-3", "LT-4"])("refuses item %s that is done, carried or dropped, and creates nothing", async (itemId) => {
    expect(await promoteAndWake(deps, { ...request, itemId })).toEqual({ ok: false, error: "promote.item_not_open" });
    expect(forge.issues).toEqual([]);
    expect(api.calls).toEqual([]);
  });

  it("refuses a project without the cockpit label before any issue exists", async () => {
    forge.labels.clear();

    expect(await promoteAndWake(deps, request)).toEqual({ ok: false, error: "promote.label_missing" });
    expect(forge.calls.filter((call) => call.method === "POST")).toEqual([]);
    expect(api.calls).toEqual([]);
  });

  it("refuses an active roadmap and an unknown slug as not queued", async () => {
    view = laterView({ kind: "active" });
    expect(await promoteAndWake(deps, request)).toEqual({ ok: false, error: "promote.not_queued" });
    expect(await promoteAndWake(deps, { ...request, slug: "omega" })).toEqual({ ok: false, error: "promote.not_queued" });
    expect(forge.issues).toEqual([]);
  });

  it("creates the issue and answers no wake where routines cannot be fired", async () => {
    const result = await promoteAndWake({ ...deps, getWake: () => Promise.resolve(null) }, request);

    expect(result).toMatchObject({ ok: true, value: { promotion: { issueNumber: 1, alreadyPromoted: false }, wake: null } });
    expect(api.calls).toEqual([]);
  });
});

describe("the roadmap page's promote action", () => {
  const source = readFileSync(new URL("../../app/(app)/projects/[owner]/[name]/roadmaps/[slug]/actions.ts", import.meta.url), "utf8");

  it("promotes through promoteAndWake and keeps no copy of its steps", () => {
    expect(source).toContain("await promoteAndWake(");
    expect(source).not.toMatch(/\bpromoteRoadmap\(/);
    expect(source).not.toMatch(/\bwakeAfterIssue\b/);
    expect(source).not.toMatch(/\bloadRoadmapView\(repository, parsed/);
  });
});
