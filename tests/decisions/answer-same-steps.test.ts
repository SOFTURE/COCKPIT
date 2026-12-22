import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { findAnswers, recordAnswerIssueClosed } from "../../modules/projects/answers.ts";
import { insertRepository } from "../../modules/projects/queries.ts";
import { recordRead } from "../../modules/projects/reads.ts";
import { STALE_CLAIM_MS } from "../../src/decisions/answer-limits.ts";
import { answerEntry, type AnswerEntryInput } from "../../src/decisions/answer-entry.ts";
import { createForgeClient } from "../../src/forge/client.ts";
import { parseAnswerMarkers } from "../../src/inbox/answer-marker.ts";
import type { OwnerQueueEntry } from "../../src/state/state-schema.ts";
import { TEST_FORGE_API } from "../support/fake-forge-routes.ts";
import { createMemoryForge, type MemoryForge } from "../support/memory-forge.ts";
import { createStateFixture } from "../support/state-fixture.ts";
import { createTestContext, TEST_START, type TestContext } from "../support/test-context.ts";

const FULL_NAME = "example-org/alpha-app";

function createStep(item: string, source = "context/foundation/roadmap.md#Owner decisions and checks"): OwnerQueueEntry {
  return { id: `oq-${item}`, kind: "step", source, item, since: "2026-10-30", text: `**${item}**: owner step: Refresh the connector's tools` };
}

const STEPS = ["AL-1", "AL-2", "AL-3"].map((item) => createStep(item));

describe("answerEntry for a step several entries share", () => {
  let context: TestContext;
  let forge: MemoryForge;
  let input: AnswerEntryInput;

  async function storeEntries(entries: OwnerQueueEntry[]) {
    const state = createStateFixture({ owner_queue: entries });
    expect((await recordRead(context.db, { key: FULL_NAME, status: "ok", issuesStatus: "ok", state, issues: [], readAt: context.clock.now() })).ok).toBe(true);
  }

  async function readAnswers() {
    const answers = await findAnswers(context.db);
    if (!answers.ok) {
      throw new Error("readAnswers: reading failed");
    }
    return answers.value.map((row) => [row.entryId, row.answer, row.status, row.issueNumber]).sort();
  }

  const markedEntries = (index: number) => parseAnswerMarkers(forge.issues[index]?.body ?? "").map((marker) => marker.entry);

  beforeEach(async () => {
    context = await createTestContext();
    forge = createMemoryForge(FULL_NAME, () => context.clock.now());
    await insertRepository(context.db, { key: FULL_NAME, fullName: FULL_NAME, defaultBranch: "main", hasState: true, missingPermissions: [], checkedAt: TEST_START });
    await storeEntries(STEPS);
    input = {
      db: context.db,
      wake: null,
      client: createForgeClient({ token: "test-token", baseUrl: TEST_FORGE_API, fetch: forge.fetch }),
      clock: context.clock,
      userId: "user-1",
      answeredByName: "Ada Example",
      repositoryKey: FULL_NAME,
      entryId: "oq-AL-1",
      entryText: STEPS[0]?.text ?? "",
      answer: "yes",
      note: null,
    };
  });

  afterEach(async () => {
    await context.database.close();
  });

  it("creates one issue that names and marks every entry, and records the answer for each", async () => {
    expect(await answerEntry(input)).toMatchObject({ ok: true, value: { issueNumber: 1, alreadyAnswered: false } });

    expect(forge.issues).toHaveLength(1);
    expect(markedEntries(0)).toEqual(["oq-AL-1", "oq-AL-2", "oq-AL-3"]);
    expect(forge.issues[0]?.body).toContain("- `oq-AL-2` (AL-2) in `context/foundation/roadmap.md#Owner decisions and checks`");
    expect(await readAnswers()).toEqual(STEPS.map((step) => [step.id, "yes", "sent", 1]));
    // Any of them, answered again, returns that issue.
    expect(await answerEntry({ ...input, entryId: "oq-AL-3", entryText: STEPS[2]?.text ?? "" })).toMatchObject({ ok: true, value: { issueNumber: 1, alreadyAnswered: true } });
    expect(forge.issues).toHaveLength(1);
  });

  it("answers only the entries the owner saw", async () => {
    await answerEntry({ ...input, sameStepIds: ["oq-AL-2", "oq-gone"] });
    expect(markedEntries(0)).toEqual(["oq-AL-1", "oq-AL-2"]);
    expect(await readAnswers()).toEqual([["oq-AL-1", "yes", "sent", 1], ["oq-AL-2", "yes", "sent", 1]]);
  });

  it("leaves out an entry that has an answer of its own", async () => {
    await answerEntry({ ...input, entryId: "oq-AL-2", entryText: STEPS[1]?.text ?? "", answer: "no", sameStepIds: [] });
    await answerEntry(input);
    expect(markedEntries(1)).toEqual(["oq-AL-1", "oq-AL-3"]);
    expect(await readAnswers()).toEqual([["oq-AL-1", "yes", "sent", 2], ["oq-AL-2", "no", "sent", 1], ["oq-AL-3", "yes", "sent", 2]]);
  });

  it("answers each entry once when two of them are answered at the same time", async () => {
    await Promise.all([answerEntry(input), answerEntry({ ...input, entryId: "oq-AL-2", entryText: STEPS[1]?.text ?? "" })]);
    expect(forge.issues.flatMap((_issue, index) => markedEntries(index)).sort()).toEqual(["oq-AL-1", "oq-AL-2", "oq-AL-3"]);
  });

  it("leaves every entry open when the forge refuses the issue", async () => {
    forge.createFailures.push({ status: 403 });
    expect(await answerEntry(input)).toEqual({ ok: false, error: "decisions.forge_refused" });
    expect(await readAnswers()).toEqual([]);
  });

  it("adopts the issue a request that died left behind, for every entry it answers", async () => {
    forge.createFailures.push({ status: 504, created: true });
    forge.failingListings = 1;
    expect(await answerEntry(input)).toEqual({ ok: false, error: "decisions.forge_unavailable" });
    context.clock.advance(STALE_CLAIM_MS + 1);

    expect(await answerEntry({ ...input, answer: "no" })).toMatchObject({ ok: true, value: { answer: "yes", issueNumber: 1, alreadyAnswered: true } });
    expect(await readAnswers()).toEqual(STEPS.map((step) => [step.id, "yes", "sent", 1]));
  });

  it("takes over every claim of a request that died without an issue", async () => {
    forge.createFailures.push({ status: 504 });
    forge.failingListings = 1;
    expect((await answerEntry(input)).ok).toBe(false);
    context.clock.advance(STALE_CLAIM_MS + 1);

    expect(await answerEntry(input)).toMatchObject({ ok: true, value: { issueNumber: 1, alreadyAnswered: false } });
    expect(markedEntries(0)).toEqual(["oq-AL-1", "oq-AL-2", "oq-AL-3"]);
    expect(await readAnswers()).toEqual(STEPS.map((step) => [step.id, "yes", "sent", 1]));
  });

  it("answers put-off steps again together, and puts their Later back when the forge refuses", async () => {
    const kept = ["AL-1", "AL-2"].map((item) => createStep(item, "context/workflow.json#routines.packageUpdates.ownerSteps"));
    await storeEntries(kept);
    await answerEntry({ ...input, answer: "later" });
    const sent = await findAnswers(context.db);
    for (const row of sent.ok ? sent.value : []) {
      await recordAnswerIssueClosed(context.db, row.id, context.clock.now());
    }
    forge.createFailures.push({ status: 403 });
    expect((await answerEntry(input)).ok).toBe(false);
    expect(await readAnswers()).toEqual(kept.map((step) => [step.id, "later", "sent", 1]));

    expect((await answerEntry(input)).ok).toBe(true);
    expect(await readAnswers()).toEqual(kept.map((step) => [step.id, "yes", "sent", 2]));
  });

  it("refuses the release entry and a step held until its release", async () => {
    const word: OwnerQueueEntry = { ...createStep("AL-1", "context/foundation/roadmap.md#At a glance"), id: "oq-word", kind: "word", item: null, text: "release: AL-1 merged and waiting for a release" };
    const held = { ...createStep("AL-1"), id: "oq-held", text: "**AL-1**: owner step: Refresh the tools after the release" };
    await storeEntries([word, held]);
    for (const entry of [word, held]) {
      expect(await answerEntry({ ...input, entryId: entry.id, entryText: entry.text })).toEqual({ ok: false, error: "decisions.entry_gone" });
    }
    expect(forge.issues).toEqual([]);
  });
});
