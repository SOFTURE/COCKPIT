// Migration projects/0015 (WD-1): every broadcast stored before it is an issue broadcast; a workflow broadcast holds its
// workflow and no body; a dispatched send holds its ref.
import { readFile } from "node:fs/promises";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { claimSend, findBroadcasts, markSendDispatched, saveBroadcast } from "../../modules/projects/broadcasts.ts";
import { createTestContext, TEST_START, type TestContext } from "../support/test-context.ts";

const MIGRATION = new URL("../../modules/projects/migrations/0015_add_broadcast_kind.sql", import.meta.url);
const OLD_ID = "5f9b7a6c-8bae-4fc0-9c4d-6e7f8091a2b3";
const WORKFLOW_ID = "6a0c8b7d-9cbf-4ad1-8d5e-7f8091a2b3c4";

async function readRollback(): Promise<string> {
  const text = await readFile(MIGRATION, "utf8");
  const line = text.split("\n").find((candidate) => candidate.startsWith("-- Rollback:")) ?? "";
  return line.slice("-- Rollback:".length).replace(/; then$/, ";");
}

describe("migration projects/0015: broadcast kind", () => {
  let context: TestContext;

  beforeEach(async () => {
    context = await createTestContext();
  });

  afterEach(async () => {
    await context.database.close();
  });

  it("rolls back to the 0014 shape, then reads every stored broadcast as an issue broadcast", async () => {
    const client = context.database.client;
    await client.exec(await readRollback());
    await client.query(
      "INSERT INTO projects.broadcasts (id, title, body, sent_by, origin, created_at) VALUES ($1, 'Old', 'Body', 'user-1', 'panel', now())",
      [OLD_ID],
    );

    await client.exec(`BEGIN; SET LOCAL search_path TO projects, public; ${await readFile(MIGRATION, "utf8")} COMMIT;`);

    const broadcasts = await findBroadcasts(context.db);
    expect(broadcasts.ok && broadcasts.value).toMatchObject([{ id: OLD_ID, kind: "issue", body: "Body" }]);
  });

  it("stores a workflow broadcast with its workflow and inputs, and a dispatched send with its ref", async () => {
    const workflow = { path: ".github/workflows/quality.yml", inputs: { scope: "all" } };
    const base = { id: WORKFLOW_ID, title: "Weekly quality review", sentBy: "user-1", sentByName: null, origin: "panel" as const, originClient: null, createdAt: TEST_START };
    expect((await saveBroadcast(context.db, { ...base, kind: "workflow", workflow })).ok).toBe(true);
    const claim = await claimSend(context.db, { broadcastId: WORKFLOW_ID, repositoryKey: "example-org/alpha-app", fullName: "example-org/alpha-app", at: TEST_START });
    if (!claim.ok || claim.value.kind !== "claimed") throw new Error("the send was not claimed");
    expect((await markSendDispatched(context.db, claim.value.id, { ref: "main", runId: 900, runUrl: null, at: TEST_START })).ok).toBe(true);

    const broadcasts = await findBroadcasts(context.db);
    expect(broadcasts.ok && broadcasts.value).toMatchObject([{ id: WORKFLOW_ID, kind: "workflow", workflow }]);
  });

  it("refuses a workflow broadcast with a body, an issue broadcast without one, a path outside the workflows and a dispatched send without its ref", async () => {
    const client = context.database.client;
    const insert = (kind: string, body: string | null, path: string | null, inputs: string | null) =>
      client.query(
        "INSERT INTO projects.broadcasts (id, title, body, sent_by, origin, created_at, kind, workflow_path, workflow_inputs) VALUES (gen_random_uuid(), 't', $1, 'user-1', 'panel', now(), $2, $3, $4)",
        [body, kind, path, inputs],
      );
    await expect(insert("workflow", "Body", ".github/workflows/quality.yml", "{}")).rejects.toThrow(/broadcasts_kind_fields/);
    await expect(insert("issue", null, null, null)).rejects.toThrow(/broadcasts_kind_fields/);
    await expect(insert("workflow", null, "scripts/run.yml", "{}")).rejects.toThrow(/workflow_path/);
    await expect(insert("workflow", null, ".github/workflows/quality.yml", "[]")).rejects.toThrow(/workflow_inputs/);
    await expect(
      client.query(
        "INSERT INTO projects.broadcasts (id, title, body, sent_by, origin, created_at) VALUES (gen_random_uuid(), 't', 'b', 'user-1', 'panel', now())",
      ),
    ).rejects.toThrow(/kind/);

    await saveBroadcast(context.db, { id: WORKFLOW_ID, title: "t", kind: "workflow", workflow: { path: ".github/workflows/quality.yml", inputs: {} }, sentBy: "user-1", sentByName: null, origin: "panel", originClient: null, createdAt: TEST_START });
    await expect(
      client.query(
        "INSERT INTO projects.broadcast_sends (broadcast_id, repository_key, full_name, status, updated_at) VALUES ($1, 'k', 'k', 'dispatched', now())",
        [WORKFLOW_ID],
      ),
    ).rejects.toThrow(/broadcast_sends_dispatched_has_ref/);
  });
});
