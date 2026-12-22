import { describe, expect, it } from "vitest";
import { buildInbox, type InboxAnswer, type InboxSource } from "../../src/inbox/build-inbox.ts";
import { formatAnswerMarker } from "../../src/inbox/answer-marker.ts";
import { getEntrySummary } from "../../src/inbox/entry-summary.ts";
import { getEntryItems } from "../../src/inbox/same-steps.ts";
import type { OwnerQueueEntry } from "../../src/state/state-schema.ts";
import { createStateFixture } from "../support/state-fixture.ts";

const KEY = "example-org/alpha-app";
const NOW = new Date("2026-11-20T09:00:00Z");

function step(item: string, since: string, overrides: Partial<OwnerQueueEntry> = {}): OwnerQueueEntry {
  return { id: `oq-${item}`, kind: "step", source: "context/foundation/roadmap.md#Owner decisions and checks", item, since, text: `**${item}**: owner step: Refresh the connector's tools`, ...overrides };
}

const STEPS = [step("AL-3", "2026-11-12"), step("AL-1", "2026-11-10"), step("AL-2", "2026-11-11")];

function build(entries: OwnerQueueEntry[], options: { issues?: unknown[]; answers?: InboxAnswer[]; more?: InboxSource[] } = {}) {
  const source = { key: KEY, fullName: KEY, state: createStateFixture({ owner_queue: entries }), issues: options.issues ?? [] };
  return buildInbox([source, ...(options.more ?? [])], NOW, "UTC", options.answers ?? []);
}

function answer(entry: OwnerQueueEntry, issueNumber: number): InboxAnswer {
  const issueUrl = `https://forge.example.test/issues/${String(issueNumber)}`;
  return { repositoryKey: KEY, fullName: KEY, entryId: entry.id, entryText: entry.text, entryKind: entry.kind, answer: "yes", note: null, answeredByName: null, answeredAt: NOW, status: "sent", issueNumber, issueUrl };
}

describe("same steps in the inbox", () => {
  it("shows the same step of three items as one waiting entry, the oldest, with every item", () => {
    const inbox = build(STEPS);
    expect(inbox.unansweredCount).toBe(1);
    expect(inbox.rows.map((row) => [row.entry.id, row.ageDays, row.sameSteps?.map((same) => same.id)])).toEqual([["oq-AL-1", 10, ["oq-AL-2", "oq-AL-3"]]]);
    const [row] = inbox.rows;
    expect(row === undefined ? [] : getEntryItems([row.entry, ...(row.sameSteps ?? [])])).toEqual(["AL-1", "AL-2", "AL-3"]);
  });

  it("merges a step the project already merged with a later one of its own", () => {
    const merged = step("AL-1", "2026-11-10", { item: null, text: "owner step: refresh the connector's tools (AL-1, AL-2)" });
    const [row] = build([merged, step("AL-3", "2026-11-12")]).rows;
    expect(row === undefined ? [] : getEntryItems([row.entry, ...(row.sameSteps ?? [])])).toEqual(["AL-1", "AL-2", "AL-3"]);
    expect(getEntrySummary(merged.text, null)).toMatchObject({ title: "Refresh the connector's tools", steps: null });
  });

  it("reads a schema 5 step for after the release, its items at the end, without its label", () => {
    const entry = step("AL-1", "2026-11-10", { text: "owner step (after release): refresh the connector's tools (**AL-1**, **AL-2**)", after_release: true });
    const [row] = build([entry]).rows;
    expect(row === undefined ? [] : getEntryItems([row.entry])).toEqual(["AL-1", "AL-2"]);
    expect(getEntrySummary(entry.text, entry.item).title).toBe("Refresh the connector's tools");
  });

  it("keeps apart steps of two projects, steps that differ in any field, and equal decisions", () => {
    const other = { key: "example-org/beta-app", fullName: "example-org/beta-app", state: createStateFixture({ owner_queue: [step("AL-1", "2026-11-10")] }), issues: [] };
    expect(build([step("AL-1", "2026-11-10")], { more: [other] }).rows).toHaveLength(2);
    expect(build([step("AL-1", "2026-11-10"), step("AL-2", "2026-11-10", { steps: ["Open Settings"] })]).rows).toHaveLength(2);
    expect(build([step("AL-1", "2026-11-10"), step("AL-2", "2026-11-10", { kind: "secret" })]).rows).toHaveLength(2);
    expect(build(["AL-1", "AL-2"].map((item) => step(item, "2026-11-10", { kind: "decision", text: `**${item}**: keep it` }))).rows).toHaveLength(2);
  });

  it("shows one answer for all of them, and one row of history once they left", () => {
    const answers = STEPS.map((entry) => answer(entry, 9));
    const inbox = build(STEPS, { answers });
    expect(inbox).toMatchObject({ unansweredCount: 0, answeredCount: 1, rows: [{ answer: { kind: "sent", issueNumber: 9 } }] });
    expect(inbox.rows[0]?.sameSteps).toHaveLength(2);
    expect(build([], { answers }).history.map((row) => row.issueNumber)).toEqual([9]);
  });

  it("keeps an entry answered on its own apart from those still open", () => {
    const [last, first, middle] = STEPS as [OwnerQueueEntry, OwnerQueueEntry, OwnerQueueEntry];
    const inbox = build([last, first, middle], { answers: [answer(first, 9)] });
    expect(inbox.rows.map((row) => [row.entry.id, row.answer.kind, row.sameSteps?.length ?? 0])).toEqual([
      ["oq-AL-1", "sent", 0],
      ["oq-AL-2", "open", 1],
    ]);
  });

  it("reads every marker of an issue the scan found", () => {
    const body = STEPS.map((entry) => formatAnswerMarker({ entry: entry.id, answer: "yes" })).join("\n");
    const issue = { number: 4, state: "open", body, url: "https://forge.example.test/issues/4" };
    expect(build(STEPS, { issues: [issue] })).toMatchObject({ unansweredCount: 0, rows: [{ answer: { issueNumber: 4 } }] });
  });

  it("drops the release entry without an answer, keeps an answer once given to it as history, and holds later steps", () => {
    const word: OwnerQueueEntry = { ...step("AL-1", "2026-11-10"), id: "oq-word", kind: "word", item: null, source: "context/foundation/roadmap.md#At a glance", text: "release: AL-1 merged and waiting for a release" };
    const later = step("AL-1", "2026-11-10", { text: "**AL-1**: owner step: Refresh the tools after the release" });
    expect(build([word, later])).toMatchObject({ rows: [], unansweredCount: 0, history: [] });
    expect(build([word, later], { answers: [answer(word, 9), answer(later, 10)] }).history.map((row) => row.issueNumber)).toEqual([9]);
  });
});
