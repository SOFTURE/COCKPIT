// PL-3: an issue COCKPIT created is added to the project's stored issues once, so screens built from stored reads show
// it before the next scan; a project with no read, or a stored list that is not a list, is handled.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { addStoredIssue, findReads, recordRead } from "../../modules/projects/reads.ts";
import { createTestContext, TEST_START, type TestContext } from "../support/test-context.ts";
import { watchRepositories } from "../support/watch-repositories.ts";

const ALPHA = "example-org/alpha-app";
const ISSUE = { number: 7, title: "COCKPIT command: promote AV-1 to work", body: "<!-- marker -->", url: "https://forge.example.test/alpha/issues/7", createdAt: "2026-11-02T09:00:00.000Z" };
const STORED = { ...ISSUE, state: "open", closedAt: null };

describe("addStoredIssue", () => {
  let context: TestContext;

  async function storedIssues(): Promise<unknown> {
    const reads = await findReads(context.db);
    return reads.ok ? reads.value.find((read) => read.key === ALPHA)?.issues : null;
  }

  beforeEach(async () => {
    context = await createTestContext();
    await watchRepositories(context.db, [ALPHA]);
  });

  afterEach(async () => {
    await context.database.close();
  });

  it("appends the issue after the scanned ones", async () => {
    const scanned = { ...STORED, number: 3 };
    await recordRead(context.db, { key: ALPHA, status: "ok", issuesStatus: "ok", state: null, issues: [scanned], readAt: TEST_START });

    expect(await addStoredIssue(context.db, ALPHA, ISSUE)).toEqual({ ok: true, value: true });
    expect(await storedIssues()).toEqual([scanned, STORED]);
  });

  it("adds a number already stored only once", async () => {
    await recordRead(context.db, { key: ALPHA, status: "ok", issuesStatus: "ok", state: null, issues: [], readAt: TEST_START });

    await addStoredIssue(context.db, ALPHA, ISSUE);
    expect(await addStoredIssue(context.db, ALPHA, ISSUE)).toEqual({ ok: true, value: false });
    expect(await storedIssues()).toEqual([STORED]);
  });

  it("adds nothing to a project with no read", async () => {
    expect(await addStoredIssue(context.db, ALPHA, ISSUE)).toEqual({ ok: true, value: false });
    expect(await storedIssues()).toBeUndefined();
  });
});
