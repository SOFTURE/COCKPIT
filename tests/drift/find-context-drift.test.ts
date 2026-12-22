// The states here are shaped as `context_state.py` (@softure-ai/skills) writes them: the active roadmap lists only its
// open rows, `done` / `total` count them all, and the rows waiting for a release are one `word` entry of the queue.
import { describe, expect, it } from "vitest";
import { findContextDrift } from "../../src/drift/find-context-drift.ts";
import type { ProjectState } from "../../src/state/state-schema.ts";
import { createStateFixture } from "../support/state-fixture.ts";

type Item = NonNullable<ProjectState["active_roadmap"]>["items"][number];
type Entry = ProjectState["owner_queue"][number];

const PATH = "context/foundation/roadmap.md";

function item(id: string, status: string): Item {
  return { id, change_id: null, outcome: null, status, stage: null, since: null, detail: null, prerequisites: [], mode: "autonomous" };
}

function stateWith(rows: { readonly done: number; readonly open?: readonly Item[] }, ownerQueue: Entry[] = []): ProjectState {
  const base = createStateFixture({ owner_queue: ownerQueue });
  if (base.active_roadmap === null) {
    throw new Error("the fixture has an active roadmap");
  }
  const items = [...(rows.open ?? [])];
  return { ...base, updated_at: BEFORE_RELEASE, active_roadmap: { ...base.active_roadmap, path: PATH, items, done: rows.done, total: rows.done + items.length } };
}

function releaseWord(items: string, since: string | null, source = `${PATH}#At a glance`): Entry {
  return { id: "oq-9f8e7d", kind: "word", source, item: null, since, text: `release: ${items} merged and waiting for a release` };
}

const RELEASE = { version: "v1.4.0", date: "2026-11-15", publishedAt: "2026-11-15T10:00:00Z" };
const BEFORE_RELEASE = "2026-11-15T09:59:59Z";

describe("findContextDrift", () => {
  it("finds nothing for a settled project", () => {
    expect(findContextDrift({ state: stateWith({ done: 1, open: [item("AL-2", "in_progress")] }), release: RELEASE })).toEqual([]);
  });

  it("flags a release published after work that still waits for one, with its rows", () => {
    const state = stateWith({ done: 2, open: [item("AL-3", "ready")] }, [releaseWord("AL-1, AL-2", "2026-11-10")]);
    expect(findContextDrift({ state, release: RELEASE })).toEqual([{ kind: "release_not_settled", version: "v1.4.0", date: "2026-11-15", items: ["AL-1", "AL-2"] }]);
  });

  it("does not flag a state written after the release: its rows may have merged since, whatever the word's own date says", () => {
    // context_state.py keeps `since` when it rewrites the word for other rows.
    const state = { ...stateWith({ done: 2 }, [releaseWord("AL-2", "2026-11-01")]), updated_at: "2026-11-15T10:00:00Z" };
    expect(findContextDrift({ state, release: RELEASE })).toEqual([]);
  });

  it("reads only the active roadmap's own release word", () => {
    const state = stateWith({ done: 1, open: [item("AL-2", "ready")] }, [releaseWord("PA-1", "2026-11-10", "context/foundation/roadmaps/roadmap-payments.md#At a glance")]);
    expect(findContextDrift({ state, release: RELEASE })).toEqual([]);
  });

  it("does not flag waiting rows when the forge has no release, an undated one or an unreadable one", () => {
    const state = stateWith({ done: 1 }, [releaseWord("AL-1", "2026-11-10")]);
    for (const release of [null, { version: "v1.4.0", date: null, publishedAt: null }, { version: "v1.4.0", date: "2026-11-15" }, { tag: 1 }]) {
      expect(findContextDrift({ state, release })).toEqual([]);
    }
  });

  it("flags a roadmap whose every row is done or dropped but which is still live", () => {
    expect(findContextDrift({ state: stateWith({ done: 2, open: [item("AL-2", "dropped")] }), release: null })).toEqual([{ kind: "finished_roadmap_live", slug: "alpha-v1", total: 3 }]);
  });

  it("does not call a roadmap finished while something of it waits for the owner", () => {
    expect(findContextDrift({ state: stateWith({ done: 2 }, [releaseWord("AL-1", "2026-11-16")]), release: null })).toEqual([]);
    const check: Entry = { id: "oq-1", kind: "step", source: `${PATH}#Owner decisions and checks`, item: null, since: null, text: "Set the domain" };
    expect(findContextDrift({ state: stateWith({ done: 2 }, [check]), release: null })).toEqual([]);
  });

  it("does not call an empty, an only dropped or an unfinished roadmap finished", () => {
    for (const rows of [{ done: 0 }, { done: 0, open: [item("AL-1", "dropped")] }, { done: 1, open: [item("AL-2", "blocked")] }]) {
      expect(findContextDrift({ state: stateWith(rows), release: null })).toEqual([]);
    }
  });

  it("finds nothing without a readable state or roadmap", () => {
    expect(findContextDrift({ state: null, release: RELEASE })).toEqual([]);
    expect(findContextDrift({ state: { not: "a state" }, release: null })).toEqual([]);
    expect(findContextDrift({ state: createStateFixture({ active_roadmap: null }), release: null })).toEqual([]);
  });
});
