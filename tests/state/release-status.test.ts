import { describe, expect, it } from "vitest";
import type { StoredAdapterRead } from "../../modules/adapters/reads.ts";
import { getAwaitingRelease, getDeployedAt, isReleaseStatus, isStateReleased } from "../../src/state/release-status.ts";
import type { OwnerQueueEntry } from "../../src/state/state-schema.ts";
import { createStateFixture } from "../support/state-fixture.ts";

const ROADMAP = "context/foundation/roadmap.md";

function word(text: string, since: string | null = "2026-11-10", source = `${ROADMAP}#At a glance`): OwnerQueueEntry {
  return { id: `oq-${text.length}`, kind: "word", source, item: null, since, text };
}

describe("isReleaseStatus", () => {
  it.each([
    ["word", "release: AL-1, AL-2 merged and waiting for a release"],
    ["decision", "**AL-1**: merged and waiting for the next release."],
    ["decision", "AL-1, AL-2 waits for its release"],
    ["decision", "Release and deploy the whole batch after the last item"],
  ] as const)("reads a %s that only says work waits for a release as status: %s", (kind, text) => {
    expect(isReleaseStatus({ kind, text })).toBe(true);
  });

  it.each([
    ["word", "start queued roadmap payments"],
    ["decision", "Pick the mail provider"],
    ["decision", "Release notes: which tone should they have"],
    ["decision", "Release and deploy on Friday or on Monday?"],
    ["decision", "Choose the price; the page is waiting for a release"],
    ["step", "AL-1: set the domain, the app is waiting for a release"],
    ["secret", "release: AL-1 merged and waiting for a release"],
  ] as const)("keeps a %s the owner has to answer: %s", (kind, text) => {
    expect(isReleaseStatus({ kind, text })).toBe(false);
  });

  it("reads a very long text in linear time", () => {
    const started = process.cpuUsage();
    isReleaseStatus({ kind: "decision", text: `AL-1 ${"waiting for a ".repeat(50_000)}` });
    expect(process.cpuUsage(started).user / 1000).toBeLessThan(500);
  });
});

describe("getAwaitingRelease", () => {
  it("names the items of the release entry and the day the first one started to wait", () => {
    const state = createStateFixture({ owner_queue: [word("release: AL-1, AL-2 merged and waiting for a release")] });
    expect(getAwaitingRelease(state)).toEqual({ items: ["AL-1", "AL-2"], since: "2026-11-10" });
  });

  it("reads the rows of a state that writes no such entry, each item once", () => {
    const base = createStateFixture({ owner_queue: [] });
    const row = (id: string, detail: string, since: string) => ({ id, change_id: null, outcome: null, status: "done_code", stage: null, since, detail, prerequisites: [], mode: null });
    const roadmap = base.active_roadmap;
    const items = [row("AL-4", "2026-11-12; waiting: release", "2026-11-12"), row("AL-3", "2026-11-11; waiting: release", "2026-11-11"), row("AL-5", "waiting: owner step", "2026-11-01")];
    const state = { ...base, active_roadmap: roadmap === null ? null : { ...roadmap, items } };
    expect(getAwaitingRelease(state)).toEqual({ items: ["AL-4", "AL-3"], since: "2026-11-11" });
    expect(getAwaitingRelease({ ...state, owner_queue: [word("release: AL-3 merged and waiting for a release", null)] })?.items).toEqual(["AL-3", "AL-4"]);
  });

  it("reads the status a schema 5 state writes, by roadmap when asked", () => {
    const state = createStateFixture({ schema_version: 5, owner_queue: [], release_pending: { items: ["AL-7", "AL-8"], since: "2026-11-09", sources: [`${ROADMAP}#At a glance`] } });
    expect(getAwaitingRelease(state)).toEqual({ items: ["AL-7", "AL-8"], since: "2026-11-09" });
    expect(getAwaitingRelease(state, ROADMAP)?.items).toEqual(["AL-7", "AL-8"]);
    expect(getAwaitingRelease(state, "context/foundation/roadmaps/roadmap-later.md")).toBeNull();
    expect(getAwaitingRelease({ ...state, release_pending: null })).toBeNull();
  });

  it("is null when nothing waits or there is no state", () => {
    expect(getAwaitingRelease(createStateFixture())).toBeNull();
    expect(getAwaitingRelease(null)).toBeNull();
  });
});

describe("getDeployedAt", () => {
  const KEY = "example-org/alpha-app";
  const RELEASE = { version: "v2", date: "2026-11-15", publishedAt: "2026-11-15T10:00:00Z" };
  const last = { result: "passed", version: "v2", verify: null, failedStep: null, url: "https://forge.example.test/run/1", at: "2026-11-15T10:05:00Z" };
  const deploy = (value: object): StoredAdapterRead[] => [{ key: KEY, adapter: "deploy", status: "value", value: { last, production: null, ...value }, readAt: new Date() }];

  it("is the release's time once that release runs in production, and null before", () => {
    expect(getDeployedAt(RELEASE, deploy({ production: { version: "v2", at: last.at } }), KEY)).toBe(RELEASE.publishedAt);
    expect(getDeployedAt(RELEASE, deploy({ production: { version: "v1", at: last.at } }), KEY)).toBeNull();
    expect(getDeployedAt(RELEASE, deploy({}), KEY)).toBeNull();
  });

  it("takes a published release as deployed for a project without a deploy workflow", () => {
    expect(getDeployedAt(RELEASE, [], KEY)).toBe(RELEASE.publishedAt);
    expect(getDeployedAt(RELEASE, deploy({ platform: { name: "Host", siteUrl: null } }), KEY)).toBe(RELEASE.publishedAt);
  });

  it("does not guess when the deploys or the release cannot be read", () => {
    expect(getDeployedAt(RELEASE, [{ key: KEY, adapter: "deploy", status: "unknown", reason: "runs_unreadable", readAt: new Date() }], KEY)).toBeNull();
    expect(getDeployedAt(null, [], KEY)).toBeNull();
    expect(getDeployedAt({ version: "v2", publishedAt: null }, [], KEY)).toBeNull();
  });

  it("carries only what the state had merged before it", () => {
    const state = createStateFixture({ updated_at: "2026-11-15T09:00:00Z" });
    expect(isStateReleased(state, RELEASE.publishedAt)).toBe(true);
    expect(isStateReleased({ ...state, updated_at: "2026-11-15T10:00:00Z" }, RELEASE.publishedAt)).toBe(false);
    expect(isStateReleased(state, null)).toBe(false);
  });
});
