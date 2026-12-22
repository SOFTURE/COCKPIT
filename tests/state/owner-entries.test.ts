import { describe, expect, it } from "vitest";
import { getActionableEntries, isAfterRelease } from "../../src/state/owner-entries.ts";
import type { OwnerQueueEntry, ProjectState } from "../../src/state/state-schema.ts";
import { createStateFixture } from "../support/state-fixture.ts";

const ROADMAP = "context/foundation/roadmap.md";
const AFTER = "2026-11-02T10:00:00Z";
const WORD: OwnerQueueEntry = { id: "oq-word", kind: "word", source: `${ROADMAP}#At a glance`, item: null, since: "2026-10-30", text: "release: AL-2, AL-3 merged and waiting for a release" };

function step(id: string, text: string, item: string | null = null, source = `${ROADMAP}#Owner decisions and checks`): OwnerQueueEntry {
  return { id, kind: "step", source, item, since: "2026-10-31", text };
}

function ids(owner_queue: OwnerQueueEntry[], deployedAt: string | null = null, overrides: Partial<ProjectState> = {}): string[] {
  return getActionableEntries(createStateFixture({ owner_queue, ...overrides }), deployedAt).map((entry) => entry.id);
}

function withRow(id: string, status: string): Partial<ProjectState> {
  const roadmap = createStateFixture().active_roadmap;
  const row = { id, change_id: null, outcome: null, status, stage: null, since: null, detail: null, prerequisites: [], mode: null };
  return { active_roadmap: roadmap === null ? null : { ...roadmap, items: [row] } };
}

describe("isAfterRelease", () => {
  it.each([
    "**AL-2**: owner step: refresh the connector's tools after the release",
    "After the next deploy: open Settings; press Refresh",
    "Refresh the tools once deployed",
    "Refresh the tools (after release) (AL-2, AL-3)",
    "Press Refresh; check the list [after release]",
  ])("holds for a step whose first action follows a release: %s", (text) => {
    expect(isAfterRelease({ kind: "step", text })).toBe(true);
  });

  it.each([
    "Set the secret MAIL_KEY before the release that carries AL-2",
    "Set the secret MAIL_KEY; after the deploy check the mail",
    "Set the domain, then after the release open the page",
    "Order the after-party",
  ])("does not hold for a step with something to do now: %s", (text) => {
    expect(isAfterRelease({ kind: "step", text })).toBe(false);
  });

  it("never holds back a decision", () => {
    expect(isAfterRelease({ kind: "decision", text: "Keep the banner after the release" })).toBe(false);
  });
});

describe("getActionableEntries", () => {
  const refresh = step("oq-after", "**AL-2**: owner step: refresh the tools after the release", "AL-2");

  it("leaves out the release entry and keeps every other one", () => {
    expect(ids([WORD, step("oq-now", "Set the domain"), { ...WORD, id: "oq-start", text: "start queued roadmap payments" }])).toEqual(["oq-now", "oq-start"]);
  });

  it("holds a step for after the release until the release with its item is deployed", () => {
    expect(ids([WORD, refresh])).toEqual([]);
    expect(ids([WORD, refresh], "2026-11-01T09:00:00Z")).toEqual([]);
    expect(ids([WORD, refresh], AFTER)).toEqual(["oq-after"]);
  });

  it("shows it once the project settled the release, whatever the forge says", () => {
    expect(ids([refresh])).toEqual(["oq-after"]);
    expect(ids([{ ...WORD, text: "release: AL-9 merged and waiting for a release" }, refresh])).toEqual(["oq-after"]);
  });

  it("holds a merged step until every item it lists is released", () => {
    const merged = step("oq-merged", "owner step: refresh the tools (after release) (AL-1, AL-3)");
    expect(ids([WORD, merged])).toEqual([]);
    expect(ids([merged])).toEqual(["oq-merged"]);
  });

  it("holds a step of an item still to be built, but not of a blocked one", () => {
    expect(ids([refresh], AFTER, withRow("AL-2", "in_progress"))).toEqual([]);
    expect(ids([refresh], null, withRow("AL-2", "blocked"))).toEqual(["oq-after"]);
  });

  it("shows a schema 5 step its project released from the queue, while other work still waits", () => {
    const released: OwnerQueueEntry = { ...step("oq-v5", "owner step (after release): refresh the tools"), after_release: true };
    const pending = { release_pending: { items: ["AL-9"], since: null, sources: [`${ROADMAP}#At a glance`] }, schema_version: 5 as const };
    expect(ids([released], null, pending)).toEqual(["oq-v5"]);
    expect(ids([{ ...released, after_release: undefined }], null, pending)).toEqual([]);
  });

  it("holds a step that names no item while its own roadmap waits for a release", () => {
    const unnamed = step("oq-unnamed", "Refresh the tools after the release");
    expect(ids([WORD, unnamed])).toEqual([]);
    expect(ids([WORD, { ...unnamed, source: "context/workflow.json#routines.packageUpdates.ownerSteps" }])).toEqual(["oq-unnamed"]);
  });

  it("holds a step of a roadmap closed before its release until that release is deployed", () => {
    const closed = step("oq-closed", "**AL-2**: refresh the tools after the release", "AL-2", "context/foundation/archive/2026-10-31-roadmap.md#Before the next release");
    expect(ids([closed])).toEqual([]);
    expect(ids([closed], AFTER)).toEqual(["oq-closed"]);
  });
});
