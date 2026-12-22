import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { claimAnswer, findAnswers, markAnswersSent } from "../../modules/projects/answers.ts";
import { captureLogs, type CapturedLogs } from "../support/capture-logs.ts";
import { createTestContext, type TestContext } from "../support/test-context.ts";

const KEY = "example-org/alpha-app";

describe("recording an outcome on a claim another outcome already closed", () => {
  let context: TestContext;
  let logs: CapturedLogs;

  beforeEach(async () => {
    context = await createTestContext();
    logs = captureLogs();
  });

  afterEach(async () => {
    logs.restore();
    await context.database.close();
  });

  it("keeps the first outcome and logs the late one, naming the operation and the id", async () => {
    const claimed = await claimAnswer(context.db, {
      repositoryKey: KEY,
      fullName: KEY,
      entryId: "e1",
      entryText: "Entry e1",
      entryKind: "decision",
      entrySource: "context/foundation/roadmap.md",
      entryItem: null,
      answer: "yes",
      note: null,
      answeredBy: "owner",
      answeredByName: null,
      answeredAt: new Date("2026-11-02T09:00:00Z"),
    });
    const id = claimed.ok && claimed.value.kind === "claimed" ? claimed.value.id : -1;

    expect(await markAnswersSent(context.db, [id], { number: 4, url: "https://forge.example.test/issues/4" })).toEqual({ ok: true, value: undefined });
    expect(logs.find("outcome already recorded")).toEqual([]);
    expect(await markAnswersSent(context.db, [id], { number: 9, url: "https://forge.example.test/issues/9" })).toEqual({ ok: true, value: undefined });

    const stored = await findAnswers(context.db);
    expect(stored.ok && stored.value.map((answer) => answer.issueNumber)).toEqual([4]);
    expect(logs.find("projects: outcome already recorded, this one dropped")).toEqual([
      expect.stringContaining(`operation="recording a sent answer"`),
    ]);
    expect(logs.find("outcome already recorded")[0]).toContain(`ids=${String(id)}`);
  });
});
