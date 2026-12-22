import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { claimAnswer, findAnswers, recordAnswerIssueClosed } from "../../modules/projects/answers.ts";
import { insertRepository } from "../../modules/projects/queries.ts";
import { recordRead } from "../../modules/projects/reads.ts";
import { answerEntry, type AnswerEntryInput } from "../../src/decisions/answer-entry.ts";
import { STALE_CLAIM_MS } from "../../src/decisions/answer-limits.ts";
import { formatIssueFireText } from "../../src/routines/fire-text.ts";
import { addProjectRoutine } from "../../src/routines/manage-routines.ts";
import { createTokenBox } from "../../src/routines/token-box.ts";
import { createFakeProviders, createFakeRoutinesApi, type FakeRoutinesApi } from "../routines/fake-routines-api.ts";
import { createForgeClient } from "../../src/forge/client.ts";
import { parseAnswerMarker } from "../../src/inbox/answer-marker.ts";
import type { OwnerQueueEntry } from "../../src/state/state-schema.ts";
import { TEST_FORGE_API } from "../support/fake-forge-routes.ts";
import { createMemoryForge, type MemoryForge } from "../support/memory-forge.ts";
import { createStateFixture } from "../support/state-fixture.ts";
import { captureLogs } from "../support/capture-logs.ts";
import { createTestContext, TEST_START, type TestContext } from "../support/test-context.ts";

const FULL_NAME = "example-org/alpha-app";
const ENTRY: OwnerQueueEntry = {
  id: "oq-alpha-1",
  kind: "decision",
  source: "context/foundation/roadmap.md",
  item: "AL-2",
  since: "2026-10-30",
  text: "Pick the mail provider",
};

async function storeEntries(context: TestContext, entries: OwnerQueueEntry[]) {
  const recorded = await recordRead(context.db, {
    key: FULL_NAME,
    status: "ok",
    issuesStatus: "ok",
    state: createStateFixture({ owner_queue: entries }),
    issues: [],
    readAt: context.clock.now(),
  });
  expect(recorded.ok).toBe(true);
}

describe("answerEntry", () => {
  let context: TestContext;
  let forge: MemoryForge;
  let input: AnswerEntryInput;

  async function storedAnswers() {
    const answers = await findAnswers(context.db);
    if (!answers.ok) {
      throw new Error("storedAnswers: reading failed");
    }
    return answers.value;
  }

  beforeEach(async () => {
    context = await createTestContext();
    forge = createMemoryForge(FULL_NAME, () => context.clock.now());
    await insertRepository(context.db, {
      key: FULL_NAME,
      fullName: FULL_NAME,
      defaultBranch: "main",
      hasState: true,
      missingPermissions: [],
      checkedAt: TEST_START,
    });
    await storeEntries(context, [ENTRY]);
    input = {
      db: context.db,
      wake: null,
      client: createForgeClient({ token: "test-token", baseUrl: TEST_FORGE_API, fetch: forge.fetch }),
      clock: context.clock,
      userId: "user-1",
      answeredByName: "Ada Example",
      repositoryKey: FULL_NAME,
      entryId: ENTRY.id,
      entryText: ENTRY.text,
      answer: "yes",
      note: "  Go with the cheaper one.  ",
    };
  });

  afterEach(async () => {
    await context.database.close();
  });

  it("creates one cockpit issue quoting the entry, the answer and the note, with the marker, and records it as sent", async () => {
    const result = await answerEntry(input);

    expect(result).toEqual({ ok: true, value: { answer: "yes", issueNumber: 1, issueUrl: forge.issueUrl(1), alreadyAnswered: false } });
    expect(forge.issues).toHaveLength(1);
    const [issue] = forge.issues;
    expect(issue?.labels).toEqual(["cockpit"]);
    expect(issue?.title).toBe("COCKPIT command: Yes, Pick the mail provider");
    expect(issue?.body).toContain("> Pick the mail provider");
    expect(issue?.body).toContain("- Source: `context/foundation/roadmap.md`");
    expect(issue?.body).toContain("- Item: AL-2");
    expect(issue?.body).toContain("> Go with the cheaper one.");
    expect(issue?.body).toContain("**Ada Example** answers **Yes**");
    expect(issue?.body).toContain("Note from Ada Example:");
    expect(parseAnswerMarker(issue?.body ?? "")).toEqual({ entry: "oq-alpha-1", answer: "yes" });
    const answers = await findAnswers(context.db);
    expect(answers.ok && answers.value).toMatchObject([
      { entryId: "oq-alpha-1", entryText: "Pick the mail provider", answer: "yes", note: "Go with the cheaper one.", answeredBy: "user-1", answeredByName: "Ada Example", status: "sent", issueNumber: 1 },
    ]);
  });

  it("logs the answer with the project, the entry, the issue and the account, never the note, the text or the name", async () => {
    const logs = captureLogs();
    try {
      expect((await answerEntry(input)).ok).toBe(true);
      expect((await answerEntry({ ...input, entryText: "Some other text" })).ok).toBe(false);
      const [answered] = logs.find("decisions: entry answered");
      expect(answered).toContain(`repository=${FULL_NAME}`);
      expect(answered).toContain("entry=oq-alpha-1");
      expect(answered).toContain("answer=yes");
      expect(answered).toContain("issue=1");
      expect(answered).toContain("user_id=user-1");
      expect(logs.find("decisions: entry answer refused")[0]).toContain("code=decisions.entry_changed");
      expect(logs.find("forge: forge issue created")[0]).toContain(`repository=${FULL_NAME}`);
      const all = logs.lines().join("\n");
      for (const secret of ["cheaper", "Pick the mail provider", "Ada Example", "test-token"]) {
        expect(all).not.toContain(secret);
      }
    } finally {
      logs.restore();
    }
  });

  it("answers a routine owner step Done: one cockpit issue with the marker's yes and the confirmed step, recorded with its kind", async () => {
    const step: OwnerQueueEntry = {
      id: "oq-alpha-r1",
      kind: "secret",
      source: "context/workflow.json#routines.packageUpdates.ownerSteps",
      item: null,
      since: "2026-11-24",
      text: "@example/mail 0.3.0: set the production secret MAIL_KEY_SECRET (#42)",
    };
    await storeEntries(context, [ENTRY, step]);

    const result = await answerEntry({ ...input, entryId: step.id, entryText: step.text, note: null });

    expect(result.ok && result.value.issueNumber).toBe(1);
    expect(forge.issues).toHaveLength(1);
    const [issue] = forge.issues;
    expect(issue?.labels).toEqual(["cockpit"]);
    expect(issue?.title).toBe(`COCKPIT command: Done, ${step.text}`);
    expect(issue?.body).toContain("**Ada Example** answers **Done**");
    expect(issue?.body).toContain('set `"confirmed": "#<this issue>"` on that `ownerSteps` entry');
    expect(parseAnswerMarker(issue?.body ?? "")).toEqual({ entry: "oq-alpha-r1", answer: "yes" });
    const answers = await findAnswers(context.db);
    expect(answers.ok && answers.value).toMatchObject([{ entryId: "oq-alpha-r1", entryKind: "secret", answer: "yes", status: "sent" }]);
  });

  it.each([
    ["a routine's owner step", "later", "context/workflow.json#routines.packageUpdates.ownerSteps"],
    ["a release word", "later", "context/foundation/roadmap.md#At a glance"],
    ["a release word", "no", "context/foundation/roadmap.md#At a glance"],
  ] as const)("answers %s again after a settled %s: one new issue, even from two answers at once", async (_entry, first, entrySource) => {
    const step: OwnerQueueEntry = { ...ENTRY, id: "oq-alpha-r1", kind: "step", source: entrySource };
    await storeEntries(context, [step]);
    const answer = { ...input, entryId: step.id, entryText: step.text, note: null };
    expect((await answerEntry({ ...answer, answer: first })).ok).toBe(true);
    // Until its issue is closed, it is the entry's answer.
    expect(await answerEntry(answer)).toMatchObject({ ok: true, value: { answer: first, alreadyAnswered: true } });
    const [sent] = await storedAnswers();
    await recordAnswerIssueClosed(context.db, sent?.id ?? 0, context.clock.now());
    context.clock.advance(10 * 60_000);

    const results = await Promise.all([answerEntry(answer), answerEntry(answer)]);

    expect(results.filter((result) => result.ok && !result.value.alreadyAnswered)).toHaveLength(1);
    expect(forge.issues).toHaveLength(2);
    expect(await storedAnswers()).toMatchObject([{ answer: "yes", status: "sent", issueNumber: 2, issueClosedAt: null }]);
  });

  it("keeps the settled Later when the forge refuses the new answer", async () => {
    const step: OwnerQueueEntry = { ...ENTRY, id: "oq-alpha-r1", kind: "step", source: "context/workflow.json#routines.packageUpdates.hold" };
    await storeEntries(context, [step]);
    const answer = { ...input, entryId: step.id, entryText: step.text };
    expect((await answerEntry({ ...answer, answer: "later" })).ok).toBe(true);
    await recordAnswerIssueClosed(context.db, (await storedAnswers())[0]?.id ?? 0, context.clock.now());
    const settled = await storedAnswers();
    forge.createFailures.push({ status: 403 });

    expect(await answerEntry(answer)).toEqual({ ok: false, error: "decisions.forge_refused" });
    expect(await storedAnswers()).toEqual(settled);
  });

  it("answers an entry with a line break from a form, which sends it as CRLF", async () => {
    const entry = { ...ENTRY, text: "Pick the provider\nand its plan" };
    await storeEntries(context, [entry]);

    expect((await answerEntry({ ...input, entryText: "Pick the provider\r\nand its plan", note: "a\r\nb" })).ok).toBe(true);
    expect(await storedAnswers()).toMatchObject([{ entryText: entry.text, note: "a\nb" }]);
  });

  it("keeps a settled Later on any other entry: the project moves that one out of its queue itself", async () => {
    expect((await answerEntry({ ...input, answer: "later" })).ok).toBe(true);
    const [sent] = await storedAnswers();
    await recordAnswerIssueClosed(context.db, sent?.id ?? 0, context.clock.now());

    expect(await answerEntry(input)).toMatchObject({ ok: true, value: { answer: "later", alreadyAnswered: true } });
    expect(forge.issues).toHaveLength(1);
  });

  describe("with a routine", () => {
    let api: FakeRoutinesApi;

    beforeEach(async () => {
      api = createFakeRoutinesApi();
      const wake = { db: context.db, clock: context.clock, providers: createFakeProviders(api), box: createTokenBox("fictional-routine-token-secret-0005") };
      const added = await addProjectRoutine(wake, { repositoryKey: FULL_NAME, name: "Cockpit issues", kind: "", provider: "claude-code", settings: { triggerId: "trig_alpha" }, token: "fictional-routine-token-m3n8", enabled: true });
      expect(added.ok).toBe(true);
      input = { ...input, wake };
    });

    const firedTexts = () => api.calls.map((call) => call.text);

    it("fires it once for an answer, naming the issue, and never again for a repeat", async () => {
      expect((await answerEntry(input)).ok).toBe(true);
      await answerEntry(input);

      expect(firedTexts()).toEqual([formatIssueFireText({ fullName: FULL_NAME, number: 1 })]);
    });

    it("fires it for the issue a request that died had left behind", async () => {
      forge.createFailures.push({ status: 504, created: true });
      forge.failingListings = 1;
      await answerEntry(input);
      expect(firedTexts()).toEqual([]);
      context.clock.advance(STALE_CLAIM_MS + 1);

      expect(await answerEntry(input)).toMatchObject({ ok: true, value: { issueNumber: 1, alreadyAnswered: true } });
      expect(firedTexts()).toEqual([formatIssueFireText({ fullName: FULL_NAME, number: 1 })]);
    });
  });

  it("creates exactly one issue when the same entry is answered twice at once", async () => {
    const [first, second] = await Promise.all([answerEntry(input), answerEntry({ ...input, answer: "no" })]);

    expect(forge.issues).toHaveLength(1);
    const outcomes = [first, second].map((result) => (result.ok ? "sent" : result.error));
    expect(outcomes).toContain("sent");
    expect(outcomes.filter((outcome) => outcome === "sent").length + outcomes.filter((outcome) => outcome === "decisions.answer_in_progress").length).toBe(2);
    const answers = await findAnswers(context.db);
    expect(answers.ok && answers.value.length).toBe(1);
  });

  it("returns the existing answer and creates nothing when the entry was answered already", async () => {
    await answerEntry(input);
    const again = await answerEntry({ ...input, answer: "later" });

    expect(again).toEqual({ ok: true, value: { answer: "yes", issueNumber: 1, issueUrl: forge.issueUrl(1), alreadyAnswered: true } });
    expect(forge.issues).toHaveLength(1);
  });

  it("marks a cockpit issue with the cockpit marker of @softure-ai/skills 0.39", async () => {
    await answerEntry(input);

    expect(forge.issues[0]?.body).toMatch(/<!-- cockpit: \{"entry":"[^"]+","answer":"yes"\} -->$/);
  });

  it("refuses without the cockpit label, creates no issue and records nothing", async () => {
    forge.labels = new Set();

    expect(await answerEntry(input)).toEqual({ ok: false, error: "decisions.label_missing" });
    expect(forge.calls.filter((call) => call.method !== "GET")).toEqual([]);
    const answers = await findAnswers(context.db);
    expect(answers.ok && answers.value).toEqual([]);
  });

  it.each([
    [403, "decisions.forge_refused"],
    [401, "decisions.forge_unauthorized"],
    [422, "decisions.forge_refused"],
    [503, "decisions.forge_unavailable"],
  ] as const)("leaves the entry unanswered with the reason when the forge answers %i", async (status, code) => {
    forge.createFailures.push({ status });

    expect(await answerEntry(input)).toEqual({ ok: false, error: code });
    expect(forge.issues).toEqual([]);
    const answers = await findAnswers(context.db);
    expect(answers.ok && answers.value).toEqual([]);

    // Once the forge is back, the same entry can be answered.
    expect((await answerEntry(input)).ok).toBe(true);
    expect(forge.issues).toHaveLength(1);
  });

  it("adopts the issue a lost answer created instead of dropping the answer", async () => {
    forge.createFailures.push({ status: 504, created: true });

    const result = await answerEntry(input);

    expect(result).toEqual({ ok: true, value: { answer: "yes", issueNumber: 1, issueUrl: forge.issueUrl(1), alreadyAnswered: false } });
    expect(forge.issues).toHaveLength(1);
  });

  it("takes over a claim left by a request that died, adopting the issue it had created", async () => {
    const claim = await claimAnswer(context.db, {
      repositoryKey: FULL_NAME,
      fullName: FULL_NAME,
      entryId: ENTRY.id,
      entryText: ENTRY.text,
      entryKind: ENTRY.kind,
      entrySource: ENTRY.source,
      entryItem: ENTRY.item,
      answer: "no",
      note: null,
      answeredBy: "user-1",
      answeredByName: "Ada Example",
      answeredAt: context.clock.now(),
    });
    expect(claim.ok && claim.value.kind).toBe("claimed");
    expect(await answerEntry(input)).toEqual({ ok: false, error: "decisions.answer_in_progress" });

    // The dead request had created its issue before it could record it.
    forge.issues.push({ number: 1, title: "COCKPIT command: No", body: '<!-- cockpit: {"entry":"oq-alpha-1","answer":"no"} -->', labels: ["cockpit"], state: "open", createdAt: context.clock.now().toISOString() });
    context.clock.advance(STALE_CLAIM_MS + 1);

    expect(await answerEntry(input)).toEqual({ ok: true, value: { answer: "no", issueNumber: 1, issueUrl: forge.issueUrl(1), alreadyAnswered: true } });
    expect(forge.issues).toHaveLength(1);
    // The recorded answer is the one the adopted issue carries, not the later request's.
    const stored = await findAnswers(context.db);
    expect(stored.ok && stored.value.map((row) => [row.answer, row.status, row.issueNumber])).toEqual([["no", "sent", 1]]);
  });

  it.each([
    ["answers something else", { entry: "oq-alpha-1", answer: "no", ageMs: 0 }],
    ["answers another entry", { entry: "oq-alpha-2", answer: "yes", ageMs: 0 }],
    ["was created long before the claim", { entry: "oq-alpha-1", answer: "yes", ageMs: 61_000 }],
  ])("adopts no issue that %s", async (_why, { entry, answer, ageMs }) => {
    const createdAt = new Date(context.clock.now().getTime() - ageMs).toISOString();
    forge.issues.push({ number: 1, title: "COCKPIT command", body: `<!-- cockpit: {"entry":"${entry}","answer":"${answer}"} -->`, labels: ["cockpit"], state: "open", createdAt });
    forge.createFailures.push({ status: 504 });

    expect(await answerEntry(input)).toEqual({ ok: false, error: "decisions.forge_unavailable" });
    expect(await findAnswers(context.db)).toEqual({ ok: true, value: [] });
  });

  it("adopts no issue that already belongs to the entry's earlier wording", async () => {
    expect((await answerEntry(input)).ok).toBe(true);
    const reworded = { ...ENTRY, text: "Pick the mail provider, again" };
    await storeEntries(context, [reworded]);
    forge.createFailures.push({ status: 504 });

    expect(await answerEntry({ ...input, entryText: reworded.text })).toEqual({ ok: false, error: "decisions.forge_unavailable" });
  });

  it("keeps the claim when the forge lost the answer and cannot say whether the issue exists, then adopts it", async () => {
    forge.createFailures.push({ status: 504, created: true });
    forge.failingListings = 1;
    // The forge stamps the issue to the second, so it reads as older than the claim that made it.
    context.clock.advance(400);
    forge.now = () => new Date(Math.floor(context.clock.now().getTime() / 1000) * 1000);
    expect(await answerEntry(input)).toEqual({ ok: false, error: "decisions.forge_unavailable" });
    expect(await answerEntry(input)).toEqual({ ok: false, error: "decisions.answer_in_progress" });

    context.clock.advance(STALE_CLAIM_MS + 1);
    forge.failingListings = 1;
    expect(await answerEntry({ ...input, answer: "no" })).toEqual({ ok: false, error: "decisions.forge_unavailable" });

    expect(await answerEntry({ ...input, answer: "no" })).toEqual({ ok: true, value: { answer: "yes", issueNumber: 1, issueUrl: forge.issueUrl(1), alreadyAnswered: true } });
    expect(forge.issues).toHaveLength(1);
  });

  it("takes over a stale claim with no issue behind it and creates the issue", async () => {
    await claimAnswer(context.db, {
      repositoryKey: FULL_NAME,
      fullName: FULL_NAME,
      entryId: ENTRY.id,
      entryText: ENTRY.text,
      entryKind: ENTRY.kind,
      entrySource: ENTRY.source,
      entryItem: ENTRY.item,
      answer: "no",
      note: null,
      answeredBy: "user-1",
      answeredByName: "Ada Example",
      answeredAt: context.clock.now(),
    });
    context.clock.advance(STALE_CLAIM_MS + 1);

    expect(await answerEntry(input)).toEqual({ ok: true, value: { answer: "yes", issueNumber: 1, issueUrl: forge.issueUrl(1), alreadyAnswered: false } });
  });

  it("refuses an entry the project no longer lists, or whose text changed since it was shown", async () => {
    expect(await answerEntry({ ...input, entryId: "oq-unknown" })).toEqual({ ok: false, error: "decisions.entry_gone" });
    expect(await answerEntry({ ...input, entryText: "Pick a mail provider" })).toEqual({ ok: false, error: "decisions.entry_changed" });
    expect(await answerEntry({ ...input, repositoryKey: "example-org/unknown-app" })).toEqual({ ok: false, error: "decisions.project_not_watched" });
    expect(forge.calls).toEqual([]);
  });

  it("answers a reworded entry again: same id, new text, a new issue", async () => {
    await answerEntry(input);
    await storeEntries(context, [{ ...ENTRY, text: "Pick the mail provider before the release" }]);

    const result = await answerEntry({ ...input, entryText: "Pick the mail provider before the release", answer: "later" });

    expect(result).toEqual({ ok: true, value: { answer: "later", issueNumber: 2, issueUrl: forge.issueUrl(2), alreadyAnswered: false } });
    const answers = await findAnswers(context.db);
    expect(answers.ok && answers.value.map((answer) => answer.entryText)).toEqual(["Pick the mail provider", "Pick the mail provider before the release"]);
  });

  it("refuses a note over the limit and a missing forge token before touching anything", async () => {
    expect(await answerEntry({ ...input, note: "x".repeat(2001) })).toEqual({ ok: false, error: "decisions.note_too_long" });
    expect(await answerEntry({ ...input, client: null })).toEqual({ ok: false, error: "decisions.forge_not_configured" });
    expect(forge.calls).toEqual([]);
  });
});

describe("answerEntry with the same entry in two projects (F-8)", () => {
  const BETA = "example-org/beta-app";
  let context: TestContext;
  let alphaForge: MemoryForge;
  let betaForge: MemoryForge;

  beforeEach(async () => {
    context = await createTestContext();
    alphaForge = createMemoryForge(FULL_NAME, () => context.clock.now());
    betaForge = createMemoryForge(BETA, () => context.clock.now());
    for (const key of [FULL_NAME, BETA]) {
      await insertRepository(context.db, { key, fullName: key, defaultBranch: "main", hasState: true, missingPermissions: [], checkedAt: TEST_START });
      const recorded = await recordRead(context.db, {
        key,
        status: "ok",
        issuesStatus: "ok",
        state: createStateFixture({ owner_queue: [ENTRY] }),
        issues: [],
        readAt: context.clock.now(),
      });
      expect(recorded.ok).toBe(true);
    }
  });

  afterEach(async () => {
    await context.database.close();
  });

  function answerIn(repositoryKey: string, forge: MemoryForge, answer: AnswerEntryInput["answer"]) {
    return answerEntry({
      db: context.db,
      wake: null,
      client: createForgeClient({ token: "test-token", baseUrl: TEST_FORGE_API, fetch: forge.fetch }),
      clock: context.clock,
      userId: "user-1",
      answeredByName: "Ada Example",
      repositoryKey,
      entryId: ENTRY.id,
      entryText: ENTRY.text,
      answer,
      note: null,
    });
  }

  it("answers one project's entry without answering the other's, then answers the other with its own issue", async () => {
    const beta = await answerIn(BETA, betaForge, "later");
    expect(beta).toEqual({ ok: true, value: { answer: "later", issueNumber: 1, issueUrl: betaForge.issueUrl(1), alreadyAnswered: false } });
    expect(alphaForge.issues).toEqual([]);

    const alpha = await answerIn(FULL_NAME, alphaForge, "yes");
    expect(alpha).toEqual({ ok: true, value: { answer: "yes", issueNumber: 1, issueUrl: alphaForge.issueUrl(1), alreadyAnswered: false } });
    expect(betaForge.issues).toHaveLength(1);

    const answers = await findAnswers(context.db);
    expect(answers.ok && answers.value.map((row) => [row.repositoryKey, row.entryId, row.answer, row.status])).toEqual([
      [BETA, ENTRY.id, "later", "sent"],
      [FULL_NAME, ENTRY.id, "yes", "sent"],
    ]);
  });
});

