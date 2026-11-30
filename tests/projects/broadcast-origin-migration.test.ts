// Migration projects/0014 (CT-40): every broadcast stored before it becomes a panel broadcast, and from then on every
// writer names its origin.
import { readFile } from "node:fs/promises";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { findBroadcasts, saveBroadcast } from "../../modules/projects/broadcasts.ts";
import { createTestContext, TEST_START, type TestContext } from "../support/test-context.ts";

const MIGRATION = new URL("../../modules/projects/migrations/0014_add_broadcast_origin.sql", import.meta.url);
/** Applied after 0014: rolled back first, so the table has the 0014 shape again. */
const LATER_MIGRATION = new URL("../../modules/projects/migrations/0017_add_broadcast_kind.sql", import.meta.url);

/** The rollback a migration's header gives, run as written there. */
async function readRollback(migration: URL = MIGRATION): Promise<string> {
  const text = await readFile(migration, "utf8");
  const line = text.split("\n").find((candidate) => candidate.startsWith("-- Rollback:")) ?? "";
  return line.slice("-- Rollback:".length).replace(/; then$/, ";");
}

describe("migration projects/0014: broadcast origin", () => {
  let context: TestContext;

  beforeEach(async () => {
    context = await createTestContext();
  });

  afterEach(async () => {
    await context.database.close();
  });

  it("rolls back to the 0013 shape, then marks every stored broadcast as sent from the panel", async () => {
    const client = context.database.client;
    await client.exec(await readRollback(LATER_MIGRATION));
    await client.exec(await readRollback());
    for (const [id, name] of [
      ["0b6f7f0e-3c55-4b8e-9d0a-5f1c2e7a9b10", "Ada Example"],
      ["1b5f3c2e-4d6a-4b8c-9e0f-2a3b4c5d6e7f", null],
    ] as const) {
      await client.query(
        "INSERT INTO projects.broadcasts (id, title, body, sent_by, sent_by_name, created_at) VALUES ($1, 'Old', 'Body', 'user-1', $2, now())",
        [id, name],
      );
    }

    await client.exec(`BEGIN; SET LOCAL search_path TO projects, public; ${await readFile(MIGRATION, "utf8")} COMMIT;`);
    await client.exec(`BEGIN; SET LOCAL search_path TO projects, public; ${await readFile(LATER_MIGRATION, "utf8")} COMMIT;`);

    const broadcasts = await findBroadcasts(context.db);
    expect(broadcasts.ok && broadcasts.value.map((row) => [row.origin, row.originClient])).toEqual([
      ["panel", null],
      ["panel", null],
    ]);
  });

  it("refuses a broadcast stored without an origin, now that the default is gone", async () => {
    await expect(
      context.database.client.query(
        "INSERT INTO projects.broadcasts (id, title, body, sent_by, created_at) VALUES ('2c6e4d3f-5e7b-4c9d-8f1a-3b4c5d6e7f80', 'New', 'Body', 'user-1', now())",
      ),
    ).rejects.toThrow(/origin/);
  });

  it("refuses an origin outside panel and mcp, a client name on a panel broadcast, and an empty client name", async () => {
    const base = { id: "3d7f5e4a-6f8c-4dae-9a2b-4c5d6e7f8091", title: "t", kind: "issue" as const, body: "b", sentBy: "user-1", sentByName: null, createdAt: TEST_START };

    // The check holds the origin to its set; a cast is the only way past the type.
    expect((await saveBroadcast(context.db, { ...base, origin: "email" as "mcp", originClient: null })).ok).toBe(false);
    expect((await saveBroadcast(context.db, { ...base, origin: "panel", originClient: "Example Assistant" })).ok).toBe(false);
    expect((await saveBroadcast(context.db, { ...base, origin: "mcp", originClient: "" })).ok).toBe(false);
    expect((await saveBroadcast(context.db, { ...base, origin: "mcp", originClient: "Example Assistant" })).ok).toBe(true);
  });
});
