// Migration projects/0020 (remove-mail-sending): a database the earlier releases migrated holds the digest and mailing
// schemas and their ledger rows; the migration drops both schemas and their rows and leaves every other module alone.
import { readFile } from "node:fs/promises";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestContext, type TestContext } from "../support/test-context.ts";

const MIGRATION = new URL("../../modules/projects/migrations/0020_drop_digest_and_mailing.sql", import.meta.url);
const CHECKSUM = "0".repeat(64);

/** Shapes the database as a release with the digest and mailing modules left it: their schemas, data and ledger rows. */
async function addMailSchemas(context: TestContext): Promise<void> {
  await context.database.client.exec(`
    CREATE SCHEMA digest;
    CREATE TABLE digest.digests (id bigint PRIMARY KEY, status text NOT NULL, snapshot jsonb NOT NULL);
    INSERT INTO digest.digests VALUES (1, 'baseline', '{}');
    CREATE UNIQUE INDEX digests_one_pending ON digest.digests ((true)) WHERE status = 'pending';
    CREATE SCHEMA mailing;
    CREATE TABLE mailing.suppressions (recipient_key text PRIMARY KEY);
    CREATE FUNCTION mailing.is_suppressed(key text) RETURNS boolean LANGUAGE sql STABLE AS
      $$ SELECT EXISTS (SELECT 1 FROM mailing.suppressions WHERE recipient_key = key) $$;
    CREATE VIEW mailing.suppressed_recipients AS SELECT recipient_key FROM mailing.suppressions;
    INSERT INTO softure.migrations (module, version, name, checksum, module_version, method) VALUES
      ('digest', 1, 'create_digests', '${CHECKSUM}', '0.1.0', 'applied'),
      ('mailing', 1, 'create_suppressions', '${CHECKSUM}', '0.3.0', 'applied'),
      ('mailing', 2, 'create_campaigns_and_deliveries', '${CHECKSUM}', '0.3.0', 'applied');
  `);
}

async function listSchemas(context: TestContext): Promise<string[]> {
  const result = await context.database.client.query<{ name: string }>(
    "SELECT nspname AS name FROM pg_namespace WHERE nspname IN ('digest', 'mailing', 'projects', 'auth') ORDER BY nspname",
  );
  return result.rows.map((row) => row.name);
}

async function listLedgerModules(context: TestContext): Promise<string[]> {
  const result = await context.database.client.query<{ module: string }>("SELECT DISTINCT module FROM softure.migrations ORDER BY module");
  return result.rows.map((row) => row.module);
}

async function runMigration(context: TestContext): Promise<void> {
  await context.database.client.exec(`BEGIN; SET LOCAL search_path TO projects, public; ${await readFile(MIGRATION, "utf8")} COMMIT;`);
}

describe("migration projects/0020: drop the digest and mailing schemas", () => {
  let context: TestContext;

  beforeEach(async () => {
    context = await createTestContext();
  });

  afterEach(async () => {
    await context.database.close();
  });

  it("drops both schemas with their tables, functions and views, and their ledger rows", async () => {
    await addMailSchemas(context);
    expect(await listSchemas(context)).toEqual(["auth", "digest", "mailing", "projects"]);
    const before = await listLedgerModules(context);

    await runMigration(context);

    expect(await listSchemas(context)).toEqual(["auth", "projects"]);
    expect(await listLedgerModules(context)).toEqual(before.filter((module) => module !== "digest" && module !== "mailing"));
  });

  it("runs on a database that never had either schema, changing nothing else", async () => {
    const before = await listLedgerModules(context);

    await runMigration(context);

    expect(await listSchemas(context)).toEqual(["auth", "projects"]);
    expect(await listLedgerModules(context)).toEqual(before);
  });

  it("is in the ledger of a freshly migrated database, which holds no digest or mailing schema", async () => {
    const result = await context.database.client.query<{ name: string }>("SELECT name FROM softure.migrations WHERE module = 'projects' AND version = 20");
    expect(result.rows).toEqual([{ name: "drop_digest_and_mailing" }]);
    expect(await listSchemas(context)).toEqual(["auth", "projects"]);
  });
});
