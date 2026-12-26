import { describe, expect, it } from "vitest";
import { buildInbox, countWaitingRows, getInboxSection, type InboxAnswer, type InboxSource } from "../../src/inbox/build-inbox.ts";
import { STALE_CLAIM_MS } from "../../src/decisions/answer-limits.ts";
import { formatAnswerMarker } from "../../src/inbox/answer-marker.ts";
import type { OwnerQueueEntry } from "../../src/state/state-schema.ts";
import { createStateFixture } from "../support/state-fixture.ts";

const NOW = new Date("2026-11-20T09:00:00Z");
const ZONE = "Europe/Warsaw";

function entry(id: string, since: string | null, kind: OwnerQueueEntry["kind"] = "decision"): OwnerQueueEntry {
  return { id, kind, source: "context/foundation/roadmap.md", item: "AL-2", since, text: `Entry ${id}` };
}

function source(name: string, entries: OwnerQueueEntry[], issues: unknown[] = []): InboxSource {
  return { key: name, fullName: name, state: createStateFixture({ owner_queue: entries }), issues };
}

function issue(number: number, state: "open" | "closed", entryId: string) {
  return {
    number,
    state,
    title: "COCKPIT command: Yes",
    body: `Answer\n${formatAnswerMarker({ entry: entryId, answer: "yes" })}`,
    url: `https://forge.example.test/issues/${String(number)}`,
    createdAt: "2026-11-19T10:00:00Z",
    closedAt: null,
  };
}

describe("buildInbox", () => {
  it("lists the entries of every project, oldest first, with their age in days", () => {
    const inbox = buildInbox(
      [
        source("example-org/alpha-app", [entry("a1", "2026-11-10"), entry("a2", "2026-11-18")]),
        source("example-org/beta-app", []),
        source("example-org/gamma-app", [
          entry("g1", "2026-11-01", "secret"),
          entry("g2", null, "word"),
          entry("g3", "2026-11-12", "step"),
          entry("g4", "2026-11-10"),
          entry("g5", "2026-11-19"),
        ]),
      ],
      NOW,
      ZONE,
    );
    expect(inbox.rows.map((row) => [row.entry.id, row.ageDays])).toEqual([
      ["g1", 19],
      ["a1", 10],
      ["g4", 10],
      ["g3", 8],
      ["a2", 2],
      ["g5", 1],
      ["g2", null],
    ]);
    expect(inbox.unansweredCount).toBe(7);
  });

  it("shows sent for an open cockpit issue and done for a closed one, and counts only the rest", () => {
    const inbox = buildInbox(
      [source("example-org/alpha-app", [entry("a1", "2026-11-10"), entry("a2", "2026-11-11"), entry("a3", "2026-11-12")], [issue(4, "open", "a1"), issue(3, "closed", "a2")])],
      NOW,
      ZONE,
    );
    expect(inbox.rows.map((row) => [row.entry.id, row.answer.kind])).toEqual([
      ["a1", "sent"],
      ["a2", "done"],
      ["a3", "open"],
    ]);
    expect(inbox.rows[0]?.answer).toEqual({ kind: "sent", answer: "yes", issueNumber: 4, issueUrl: "https://forge.example.test/issues/4", answeredBy: null });
    expect(inbox.unansweredCount).toBe(1);
    // The answered entries the project still lists are counted apart, never as waiting.
    expect(inbox.answeredCount).toBe(2);
    expect(inbox.rows.map(getInboxSection)).toEqual(["answered", "answered", "waiting"]);
    expect(countWaitingRows(inbox.rows)).toBe(inbox.unansweredCount);
  });

  it("lists the owner work the package-update routine records, and keeps a step's kind with its answer in the history", () => {
    const routineStep: OwnerQueueEntry = {
      id: "oq-r1",
      kind: "secret",
      source: "context/workflow.json#routines.packageUpdates.ownerSteps",
      item: null,
      since: "2026-11-18",
      text: "@example/mail 0.3.0: set the production secret MAIL_KEY_SECRET (#42)",
    };
    const ownerHold: OwnerQueueEntry = { ...routineStep, id: "oq-h1", kind: "decision", source: "context/workflow.json#routines.packageUpdates.hold", text: "hold @example/billing: choose how invoices are treated (#41)" };
    const answered: InboxAnswer = {
      repositoryKey: "example-org/routine-app",
      fullName: "example-org/routine-app",
      entryId: "oq-gone",
      entryText: "@example/db 2.0.0: set the production secret DB_TOKEN (#40)",
      entryKind: "secret",
      answer: "yes",
      note: null,
      answeredByName: null,
      answeredAt: new Date("2026-11-19T08:00:00Z"),
      status: "sent",
      issueNumber: 7,
      issueUrl: "https://forge.example.test/issues/7",
    };

    const inbox = buildInbox([source("example-org/routine-app", [routineStep, ownerHold])], NOW, ZONE, [answered]);

    expect(inbox.rows.map((row) => [row.entry.id, row.entry.kind, row.answer.kind])).toEqual([
      ["oq-h1", "decision", "open"],
      ["oq-r1", "secret", "open"],
    ]);
    expect(inbox.unansweredCount).toBe(2);
    expect(inbox.history.map((row) => [row.entryText, row.entryKind, row.answer])).toEqual([[answered.entryText, "secret", "yes"]]);
  });

  it("shows an entry of a state stored with the project's HTML comments without them", () => {
    const marked = { ...entry("a1", null), text: "<!-- language: pl -->Pick the provider<!-- /language -->", why: "<!-- language: pl -->No mail goes out.<!-- /language -->" };
    const [row] = buildInbox([source("example-org/alpha-app", [marked])], NOW, ZONE).rows;
    expect([row?.entry.text, row?.entry.why]).toEqual(["Pick the provider", "No mail goes out."]);
  });

  it("is empty for projects without a stored state", () => {
    expect(buildInbox([{ key: "x/y", fullName: "x/y", state: null, issues: [] }], NOW, ZONE)).toEqual({ rows: [], unansweredCount: 0, answeredCount: 0, deferredCount: 0, history: [] });
  });

  it("builds 200 entries over 30 projects quickly (NFR-1)", () => {
    const sources = Array.from({ length: 30 }, (_unused, project) =>
      source(
        `example-org/app-${String(project)}`,
        Array.from({ length: project < 20 ? 7 : 6 }, (_also, index) => entry(`e${String(project)}-${String(index)}`, `2026-10-${String(10 + index).padStart(2, "0")}`)),
      ),
    );
    // CPU time: a busy machine makes the clock run on, never this.
    const started = process.cpuUsage();
    const inbox = buildInbox(sources, NOW, ZONE);
    expect(inbox.rows).toHaveLength(200);
    expect(process.cpuUsage(started).user / 1000).toBeLessThan(200);
  });
});

describe("buildInbox with COCKPIT's answers", () => {
  const KEY = "example-org/alpha-app";

  function answer(overrides: Partial<InboxAnswer> = {}): InboxAnswer {
    return {
      repositoryKey: KEY,
      fullName: KEY,
      entryId: "a1",
      entryText: "Entry a1",
      answer: "no",
      note: null,
      answeredByName: "Ada Example",
      answeredAt: new Date("2026-11-19T10:00:00Z"),
      status: "sent",
      issueNumber: 9,
      issueUrl: "https://forge.example.test/issues/9",
      ...overrides,
    };
  }

  it("shows sending while the issue is created, sent once recorded and done once the scanned issue is closed", () => {
    const entries = [entry("a1", "2026-11-10"), entry("a2", "2026-11-11"), entry("a3", "2026-11-12")];
    const inbox = buildInbox([source(KEY, entries, [issue(9, "closed", "a1")])], NOW, ZONE, [
      answer(),
      answer({ entryId: "a2", entryText: "Entry a2", issueNumber: 10, issueUrl: "https://forge.example.test/issues/10" }),
      answer({ entryId: "a3", entryText: "Entry a3", status: "creating", issueNumber: null, issueUrl: null, answeredAt: NOW }),
    ]);

    expect(inbox.rows.map((row) => row.answer.kind)).toEqual(["done", "sent", "sending"]);
    expect(inbox.rows[1]?.answer).toEqual({ kind: "sent", answer: "no", issueNumber: 10, issueUrl: "https://forge.example.test/issues/10", answeredBy: "Ada Example" });
    expect(inbox.unansweredCount).toBe(0);
  });

  it("opens an entry again once the answer's request is gone without an issue, and shows the issue when the scan finds it", () => {
    const at = (age: number) => [answer({ status: "creating", issueNumber: null, issueUrl: null, answeredAt: new Date(NOW.getTime() - age) })];
    const build = (issues: unknown[], age: number) => buildInbox([source(KEY, [entry("a1", "2026-11-10")], issues)], NOW, ZONE, at(age));

    expect(build([], STALE_CLAIM_MS).rows[0]?.answer.kind).toBe("sending");
    expect(build([], STALE_CLAIM_MS + 1)).toMatchObject({ rows: [{ answer: { kind: "open" } }], unansweredCount: 1 });
    expect(build([issue(9, "open", "a1")], STALE_CLAIM_MS + 1).rows[0]?.answer).toMatchObject({ kind: "sent", issueNumber: 9 });
  });

  it("puts off a routine's owner work after a settled Later, so it can be answered again, and no other entry", () => {
    const step = { ...entry("a1", "2026-11-10", "step"), source: "context/workflow.json#routines.packageUpdates.ownerSteps" };
    const later = answer({ answer: "later", issueClosedAt: NOW });
    const build = (listed: OwnerQueueEntry, given: InboxAnswer) => buildInbox([source(KEY, [listed])], NOW, ZONE, [given]);

    expect(build(step, later)).toMatchObject({ rows: [{ answer: { kind: "deferred", issueNumber: 9 } }], unansweredCount: 0, deferredCount: 1 });
    expect(build(step, { ...later, issueClosedAt: null }).rows[0]?.answer.kind).toBe("sent");
    expect(build(step, { ...later, answer: "yes" }).rows[0]?.answer.kind).toBe("done");
    expect(build(entry("a1", "2026-11-10"), later).rows[0]?.answer.kind).toBe("done");
  });

  it("puts off an owner step its rows raise after a settled Later or No, until those rows change", () => {
    const word = { ...entry("a1", "2026-11-10", "step"), source: "context/foundation/roadmap.md#At a glance" };
    for (const [given, kind] of [["later", "deferred"], ["no", "deferred"], ["yes", "done"]] as const) {
      expect(buildInbox([source(KEY, [word])], NOW, ZONE, [answer({ answer: given, issueClosedAt: NOW })]).rows[0]?.answer.kind).toBe(kind);
    }
  });

  it("opens the step an answer left for the owner in another section, which keeps the entry's id and cites the issue", () => {
    const left = { ...entry("a1", "2026-11-10", "step"), source: "context/foundation/roadmap.md#Before the next release", text: "Point the DNS record at it (left from #9)" };
    const given = answer({ entrySource: "context/foundation/roadmap.md#Owner decisions and checks", issueClosedAt: NOW });

    expect(buildInbox([source(KEY, [left])], NOW, ZONE, [given])).toMatchObject({ rows: [{ answer: { kind: "open" }, previousAnswer: { issueNumber: 9 } }], unansweredCount: 1 });
  });

  it("opens the step an answer left in the same section once its issue is closed, and keeps the answer until then", () => {
    const section = "context/foundation/roadmap.md#Before the next release";
    const left = { ...entry("a1", "2026-11-10", "step"), source: section, text: "Point the DNS record at it (left from #9)" };
    const given = answer({ entrySource: section });

    expect(buildInbox([source(KEY, [left], [issue(9, "open", "a1")])], NOW, ZONE, [given]).rows[0]?.answer.kind).toBe("sent");
    for (const settled of [
      buildInbox([source(KEY, [left])], NOW, ZONE, [{ ...given, issueClosedAt: NOW }]),
      buildInbox([source(KEY, [left], [issue(9, "closed", "a1")])], NOW, ZONE, [given]),
    ]) {
      expect(settled).toMatchObject({ rows: [{ answer: { kind: "open" }, previousAnswer: { issueNumber: 9 } }], unansweredCount: 1 });
    }
  });

  it("opens a reworded routine step whose Later was answered again, whatever its earlier issue said", () => {
    const step = { ...entry("a1", "2026-11-10", "step"), text: "Entry a1, for 0.4.0", source: "context/workflow.json#routines.packageUpdates.ownerSteps" };
    const later = { ...issue(5, "closed", "a1"), body: formatAnswerMarker({ entry: "a1", answer: "later" }) };
    const inbox = buildInbox([source(KEY, [step], [issue(9, "closed", "a1"), later])], NOW, ZONE, [answer({ issueClosedAt: NOW })]);

    expect(inbox).toMatchObject({ rows: [{ answer: { kind: "open" }, previousAnswer: { issueNumber: 9 } }], unansweredCount: 1 });
  });

  it("shows the answer given to an entry its project had put off the older way", () => {
    const putOff = { ...entry("a1", "2026-11-01"), text: "Entry a1 (later: #4)" };
    const inbox = buildInbox([source(KEY, [putOff], [issue(4, "closed", "a1")])], NOW, ZONE, [answer({ entryText: putOff.text })]);

    expect(inbox.rows[0]?.answer).toMatchObject({ kind: "sent", issueNumber: 9 });
  });

  it("opens a reworded entry again, shows the earlier answer as changed since, and does not match its issue by marker", () => {
    const reworded = { ...entry("a1", "2026-11-10"), text: "Entry a1, reworded" };
    const inbox = buildInbox([source(KEY, [reworded], [issue(9, "open", "a1")])], NOW, ZONE, [answer()]);

    expect(inbox.rows[0]?.answer).toEqual({ kind: "open" });
    expect(inbox.rows[0]?.previousAnswer).toEqual({ answer: "no", issueNumber: 9, issueUrl: "https://forge.example.test/issues/9" });
    expect(inbox.unansweredCount).toBe(1);
    expect(inbox.history).toEqual([]);
  });

  it("keeps the answer of an entry its project re-worded while settling it, because the new text cites the answer's issue", () => {
    const settling = { ...entry("a1", "2026-11-10"), text: "Entry a1. State 2026-11-24 (#9): part done, the rest stays open" };
    const inbox = buildInbox([source(KEY, [settling], [issue(9, "open", "a1")])], NOW, ZONE, [answer()]);

    expect(inbox.rows[0]?.answer).toEqual({ kind: "sent", answer: "no", issueNumber: 9, issueUrl: "https://forge.example.test/issues/9", answeredBy: "Ada Example" });
    expect(inbox.rows[0]?.previousAnswer).toBeNull();
    expect(inbox.unansweredCount).toBe(0);
  });

  it("opens a re-worded entry again when it cites another issue whose number only starts like the answer's", () => {
    const reworded = { ...entry("a1", "2026-11-10"), text: "Entry a1, see #90" };
    const inbox = buildInbox([source(KEY, [reworded])], NOW, ZONE, [answer()]);

    expect(inbox.rows[0]?.answer).toEqual({ kind: "open" });
    expect(inbox.rows[0]?.previousAnswer).toMatchObject({ issueNumber: 9 });
  });

  it("keeps an cockpit issue created outside COCKPIT as the answer when no recorded answer claims it", () => {
    const inbox = buildInbox([source(KEY, [entry("a2", "2026-11-11")], [issue(9, "open", "a1"), issue(12, "open", "a2")])], NOW, ZONE, [answer()]);

    expect(inbox.rows[0]?.answer).toMatchObject({ kind: "sent", issueNumber: 12, answeredBy: null });
  });

  it("puts off an entry its project marked later, links its issue, sorts it last and counts it apart", () => {
    const putOff = { ...entry("a1", "2026-11-01"), text: "Start the queued roadmap: once the app is stable (later: #9)" };
    const inbox = buildInbox([source(KEY, [putOff, entry("a2", "2026-11-11")], [issue(9, "closed", "a1")])], NOW, ZONE, [answer()]);

    expect(inbox.rows.map((row) => [row.entry.id, row.answer.kind])).toEqual([
      ["a2", "open"],
      ["a1", "deferred"],
    ]);
    expect(inbox.rows[1]?.answer).toEqual({ kind: "deferred", issueNumber: 9, issueUrl: "https://forge.example.test/issues/9" });
    expect(inbox.rows[1]?.previousAnswer).toBeNull();
    expect(inbox.unansweredCount).toBe(1);
    expect(inbox.deferredCount).toBe(1);
    expect(inbox.history).toEqual([]);
  });

  it("puts off an entry marked later by an issue the scan did not store, without a link", () => {
    const putOff = { ...entry("a1", "2026-11-01"), text: "Entry a1 (later: #31)" };
    const inbox = buildInbox([source(KEY, [putOff])], NOW, ZONE);

    expect(inbox.rows[0]?.answer).toEqual({ kind: "deferred", issueNumber: 31, issueUrl: null });
    expect(inbox.unansweredCount).toBe(0);
  });

  it("puts off an entry whose later marker sits inside the text, not at its end", () => {
    const putOff = { ...entry("a1", "2026-11-01"), text: "**AL-2** (later: #54, some day): two client quotes with consent" };
    const inbox = buildInbox([source(KEY, [putOff])], NOW, ZONE, [answer({ issueNumber: 54, issueUrl: "https://forge.example.test/issues/54" })]);

    expect(inbox.rows[0]?.answer).toEqual({ kind: "deferred", issueNumber: 54, issueUrl: null });
    expect(inbox.rows[0]?.previousAnswer).toBeNull();
    expect(inbox.unansweredCount).toBe(0);
  });

  it("does not read a later marker that is not the entry's own parenthesis", () => {
    const quoted = { ...entry("a1", "2026-11-01"), text: "Decide later: #4 stays open" };
    const inbox = buildInbox([source(KEY, [quoted])], NOW, ZONE);

    expect(inbox.rows[0]?.answer).toEqual({ kind: "open" });
    expect(inbox.deferredCount).toBe(0);
  });

  it("lists answers whose entry left the queue, or whose project is no longer watched, newest first", () => {
    const inbox = buildInbox([source(KEY, [entry("a2", "2026-11-11")], [issue(9, "closed", "a1")])], NOW, ZONE, [
      answer(),
      answer({ repositoryKey: "example-org/old-app", fullName: "example-org/old-app", entryId: "o1", entryText: "Old entry", answeredAt: new Date("2026-11-19T11:00:00Z"), issueNumber: 3, issueUrl: "https://forge.example.test/issues/3" }),
    ]);

    expect(inbox.history.map((row) => [row.projectName, row.entryText, row.done, row.answeredBy])).toEqual([
      ["example-org/old-app", "Old entry", false, "Ada Example"],
      [KEY, "Entry a1", true, "Ada Example"],
    ]);
    expect(inbox.rows.map((row) => row.answer.kind)).toEqual(["open"]);
  });

  it("is done once its own issue is seen closed, whatever labels that issue carries (#166)", () => {
    const closedAt = new Date("2026-11-24T08:00:00Z");
    const inbox = buildInbox([source(KEY, [entry("a2", "2026-11-11")], [])], NOW, ZONE, [
      answer({ issueClosedAt: closedAt }),
      answer({ entryId: "a2", entryText: "Entry a2", issueNumber: 10, issueUrl: "https://forge.example.test/issues/10", issueClosedAt: closedAt }),
      answer({ entryId: "a3", entryText: "Entry a3", issueNumber: 11, issueUrl: "https://forge.example.test/issues/11", issueClosedAt: null }),
      answer({ repositoryKey: "example-org/old-app", fullName: "example-org/old-app", entryId: "o1", entryText: "Old entry", issueNumber: 3, issueUrl: "https://forge.example.test/issues/3", issueClosedAt: closedAt }),
    ]);

    expect(inbox.rows.map((row) => [row.entry.id, row.answer.kind])).toEqual([["a2", "done"]]);
    expect(inbox.history.map((row) => [row.entryText, row.done])).toEqual([
      ["Entry a1", true],
      ["Entry a3", false],
      ["Old entry", true],
    ]);
  });

  it("tells two projects apart whose queues carry the same entry id and text (F-8)", () => {
    const beta = "example-org/beta-app";
    const shared = { ...entry("oq-shared", "2026-11-11"), text: "Start the queued roadmap later" };
    const recorded = answer({ repositoryKey: beta, fullName: beta, entryId: shared.id, entryText: shared.text, answer: "later" });

    const open = buildInbox([source(KEY, [shared]), source(beta, [shared])], NOW, ZONE, [recorded]);
    expect(open.rows.map((row) => [row.projectKey, row.answer.kind])).toEqual([
      [KEY, "open"],
      [beta, "sent"],
    ]);
    expect(open.unansweredCount).toBe(1);
    expect(open.history).toEqual([]);

    const markerInAlpha = buildInbox([source(KEY, [shared], [issue(4, "open", shared.id)]), source(beta, [shared])], NOW, ZONE);
    expect(markerInAlpha.rows.map((row) => [row.projectKey, row.answer.kind])).toEqual([
      [KEY, "sent"],
      [beta, "open"],
    ]);

    const left = buildInbox([source(KEY, []), source(beta, [])], NOW, ZONE, [
      recorded,
      answer({ entryId: shared.id, entryText: shared.text, issueNumber: 11, issueUrl: "https://forge.example.test/issues/11", answeredAt: new Date("2026-11-19T12:00:00Z") }),
    ]);
    expect(left.history.map((row) => [row.projectName, row.entryText, row.issueNumber])).toEqual([
      [KEY, shared.text, 11],
      [beta, shared.text, 9],
    ]);
  });
});

describe("buildInbox's source roadmap", () => {
  it("names the roadmap an entry's source file holds, active or queued, and null for any other file", () => {
    const queued = { slug: "later", title: "Roadmap later", status: "waiting", path: "context/foundation/roadmaps/roadmap-later.md", start_condition: null, done: 0, total: 0, items: [] };
    const state = createStateFixture({
      queued: [queued],
      owner_queue: [
        { ...entry("oq-1", "2026-11-18"), source: "context/foundation/roadmap.md#Owner decisions and checks" },
        { ...entry("oq-2", "2026-11-18"), source: "context/foundation/roadmaps/roadmap-later.md#Owner decisions and checks" },
        { ...entry("oq-3", "2026-11-18"), source: "context/changes/alpha/change.md#Done" },
      ],
    });
    const inbox = buildInbox([{ key: "example-org/alpha-app", fullName: "example-org/alpha-app", state, issues: [] }], NOW, ZONE);
    expect(inbox.rows.map((row) => [row.entry.id, row.sourceTitle])).toEqual([
      ["oq-1", "Alpha v1"],
      ["oq-2", "Roadmap later"],
      ["oq-3", null],
    ]);
  });
});

describe("getInboxSection", () => {
  const answer = { kind: "sent", answer: "yes", issueNumber: 3, issueUrl: "https://forge.example.test/issues/3", answeredBy: null } as const;

  it("puts an unanswered entry in waiting, an answered one in answered and a put-off one in deferred", () => {
    expect(getInboxSection({ answer: { kind: "open" } })).toBe("waiting");
    expect(getInboxSection({ answer: { kind: "sending", answer: "no" } })).toBe("answered");
    expect(getInboxSection({ answer })).toBe("answered");
    expect(getInboxSection({ answer: { ...answer, kind: "done" } })).toBe("answered");
    expect(getInboxSection({ answer: { kind: "deferred", issueNumber: 3, issueUrl: null } })).toBe("deferred");
  });

  it("counts only the waiting entries, zero for none", () => {
    expect(countWaitingRows([])).toBe(0);
    expect(countWaitingRows([{ answer: { kind: "open" } }, { answer }, { answer: { kind: "deferred", issueNumber: 3, issueUrl: null } }, { answer: { kind: "open" } }])).toBe(2);
  });
});
