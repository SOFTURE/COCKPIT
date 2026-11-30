// Migration projects/0018 (WD-3): every dispatched send stored before it takes its time from `updated_at`; a
// dispatched send needs its time, a run status is one of its set, and a missing run holds no run id.
import { readFile } from "node:fs/promises";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { findSends, saveBroadcast } from "../../modules/projects/broadcasts.ts";
import { createTestContext, TEST_START, type TestContext } from "../support/test-context.ts";

const MIGRATION = new URL("../../modules/projects/migrations/0018_add_broadcast_send_run.sql", import.meta.url);
const BROADCAST_ID = "6a0c8b7d-9cbf-4ad1-8d5e-7f8091a2b3c4";

async function readRollback(): Promise<string> {
  const text = await readFile(MIGRATION, "utf8");
  const lines = text.split("\n");
  const start = lines.findIndex((line) => line.startsWith("-- Rollback:"));
  const rollback = [];
  for (const line of lines.slice(start)) {
    if (!line.startsWith("--")) break;
    rollback.push(line.replace(/^-- (Rollback:)?\s*/, ""));
  }
  // The rollback ends with the migrations ledger line, which the test database's runner owns.
  return rollback.join(" ").replace(/ then .*$/, "");
}

describe("migration projects/0018: a dispatch's run", () => {
  let context: TestContext;

  beforeEach(async () => {
    context = await createTestContext();
    await saveBroadcast(context.db, {
      id: BROADCAST_ID,
      title: "Weekly quality review",
      kind: "workflow",
      workflow: { path: ".github/workflows/quality.yml", inputs: {} },
      sentBy: "user-1",
      sentByName: null,
      origin: "panel",
      originClient: null,
      createdAt: TEST_START,
    });
  });

  afterEach(async () => {
    await context.database.close();
  });

  it("rolls back to the 0017 shape, then gives every dispatched send its time from updated_at", async () => {
    const client = context.database.client;
    await client.exec(await readRollback());
    await client.query(
      "INSERT INTO projects.broadcast_sends (broadcast_id, repository_key, full_name, status, dispatch_ref, run_id, updated_at) VALUES ($1, 'example-org/alpha-app', 'example-org/alpha-app', 'dispatched', 'main', 900, $2)",
      [BROADCAST_ID, TEST_START],
    );

    await client.exec(`BEGIN; SET LOCAL search_path TO projects, public; ${await readFile(MIGRATION, "utf8")} COMMIT;`);

    const sends = await findSends(context.db, BROADCAST_ID);
    expect(sends.ok && sends.value).toMatchObject([{ status: "dispatched", runId: 900, dispatchedAt: TEST_START, runStatus: null, runConclusion: null }]);
  });

  it("refuses a dispatched send without its time, an unknown run status and a missing run with a run id", async () => {
    const insert = (status: string, dispatchedAt: Date | null, runStatus: string | null, runId: number | null) =>
      context.database.client.query(
        "INSERT INTO projects.broadcast_sends (broadcast_id, repository_key, full_name, status, dispatch_ref, dispatched_at, run_status, run_id, updated_at) VALUES ($1, gen_random_uuid()::text, 'k', $2, 'main', $3, $4, $5, now())",
        [BROADCAST_ID, status, dispatchedAt, runStatus, runId],
      );
    await expect(insert("dispatched", null, null, null)).rejects.toThrow(/broadcast_sends_dispatched_has_time/);
    await expect(insert("dispatched", TEST_START, "done", null)).rejects.toThrow(/run_status/);
    await expect(insert("dispatched", TEST_START, "missing", 900)).rejects.toThrow(/broadcast_sends_missing_has_no_run/);
    await expect(insert("dispatched", TEST_START, "missing", null)).resolves.toBeDefined();
  });
});
