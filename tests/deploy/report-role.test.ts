import { readFileSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestContext, type TestContext } from "../support/test-context.ts";

const SERVER_SCRIPT = readFileSync("docker/server/deploy.sh", "utf8");
const REPORT_ROLE = /\nREPORT_ROLE=(\S+)\n/.exec(SERVER_SCRIPT)?.[1] ?? "";
/** The SQL `prepare_report_role` feeds to psql as the postgres service's superuser before every report. */
const PREPARE_ROLE_SQL = /<<'REPORT_ROLE_SQL'\n([\s\S]*?)\nREPORT_ROLE_SQL\n/.exec(SERVER_SCRIPT)?.[1] ?? "";

describe("the role deploy.sh reports read as", () => {
  let context: TestContext;
  let pg: PGlite;

  beforeEach(async () => {
    context = await createTestContext();
    pg = context.database.client;
  });

  afterEach(async () => {
    await context.database.close();
  });

  async function prepareRole(role: string): Promise<void> {
    await pg.query("SELECT set_config('softure.report_role', $1, false)", [role]);
    await pg.exec(PREPARE_ROLE_SQL);
  }

  it("is a role of its own, never the app's", () => {
    expect(REPORT_ROLE).toBe("softure_report");
    expect(PREPARE_ROLE_SQL).not.toBe("");
  });

  it("reads every table of the migrated app and writes none", async () => {
    await prepareRole(REPORT_ROLE);
    const { rows: tables } = await pg.query<{ name: string }>(
      `SELECT format('%I.%I', schemaname, tablename) AS name FROM pg_tables
       WHERE schemaname <> 'information_schema' AND schemaname !~ '^pg_' ORDER BY 1`,
    );
    expect(tables.map((table) => table.name)).toContain("adapters.reads");
    await pg.exec(`SET ROLE ${REPORT_ROLE}`);
    for (const { name } of tables) {
      await pg.query(`SELECT count(*) FROM ${name}`);
      await expect(pg.query(`DELETE FROM ${name}`)).rejects.toThrow(/permission denied for table/);
    }
    await pg.exec("RESET ROLE");
  });

  it("reads a table created since the last report", async () => {
    await prepareRole(REPORT_ROLE);
    await pg.exec("CREATE TABLE created_later (id int); INSERT INTO created_later VALUES (1)");
    await prepareRole(REPORT_ROLE);
    await pg.exec(`SET ROLE ${REPORT_ROLE}`);
    const { rows } = await pg.query("SELECT id FROM created_later");
    await pg.exec("RESET ROLE");
    expect(rows).toEqual([{ id: 1 }]);
  });

  it("refuses a role that may write a table, such as the app's", async () => {
    await pg.exec("CREATE ROLE writing_role LOGIN; GRANT INSERT ON adapters.reads TO writing_role");
    await expect(prepareRole("writing_role")).rejects.toThrow("the report role writing_role can change data; name a role that only reads");
  });

  it("adopts the unmarked role an older deploy created, and keeps reporting through it", async () => {
    await pg.exec(`CREATE ROLE ${REPORT_ROLE} NOLOGIN`);
    await prepareRole(REPORT_ROLE);
    const { rows } = await pg.query("SELECT shobj_description(oid, 'pg_authid') AS mark FROM pg_authid WHERE rolname = $1", [REPORT_ROLE]);
    expect(rows).toEqual([{ mark: "softure-deploy report role" }]);
  });

  it("refuses a role with a password that deploy did not create", async () => {
    await pg.exec("CREATE ROLE reader_with_password LOGIN PASSWORD 'fictional'");
    await expect(prepareRole("reader_with_password")).rejects.toThrow("the report role reader_with_password has a password and was not created by deploy");
  });
});
