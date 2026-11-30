// Migration projects/0016 (RP-3): a read can name exactly what failed; reads stored before it name nothing.
import { readFile } from "node:fs/promises";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { insertRepository } from "../../modules/projects/queries.ts";
import { findReads, recordRead } from "../../modules/projects/reads.ts";
import { createTestContext, TEST_START, type TestContext } from "../support/test-context.ts";

const MIGRATION = new URL("../../modules/projects/migrations/0016_add_read_failure_detail.sql", import.meta.url);
const KEY = "example-org/alpha-app";

/** The rollback the migration's header gives, run as written there. */
async function readRollback(): Promise<string> {
  const text = await readFile(MIGRATION, "utf8");
  const line = text.split("\n").find((candidate) => candidate.startsWith("-- Rollback:")) ?? "";
  return line.slice("-- Rollback:".length).replace(/; then$/, ";");
}

describe("migration projects/0016: read failure detail", () => {
  let context: TestContext;

  beforeEach(async () => {
    context = await createTestContext();
    await insertRepository(context.db, { key: KEY, fullName: KEY, defaultBranch: "main", hasState: true, missingPermissions: [], checkedAt: TEST_START });
  });

  afterEach(async () => {
    await context.database.close();
  });

  it("rolls back to the 0015 shape, then reads an old failed read with no detail", async () => {
    const client = context.database.client;
    await client.exec(await readRollback());
    await client.query(
      "INSERT INTO projects.reads (repository_key, status, issues_status, state, issues, read_at, last_good_at) VALUES ($1, 'state_invalid', 'ok', NULL, '[]'::jsonb, now(), NULL)",
      [KEY],
    );

    await client.exec(`BEGIN; SET LOCAL search_path TO projects, public; ${await readFile(MIGRATION, "utf8")} COMMIT;`);

    const reads = await findReads(context.db);
    expect(reads.ok && reads.value.map((read) => [read.key, read.status, read.failureDetail])).toEqual([[KEY, "state_invalid", null]]);
  });

  it("reads a stored detail of an unknown shape as none", async () => {
    await recordRead(context.db, { key: KEY, status: "not_readable", issuesStatus: "ok", readAt: TEST_START, failureDetail: { kind: "forge", status: 403, code: "refused" } });
    await context.database.client.query(`UPDATE projects.reads SET failure_detail = '{"kind":"later","note":"x"}'::jsonb`);

    const reads = await findReads(context.db);
    expect(reads.ok && reads.value[0]?.failureDetail).toBeNull();
  });
});
