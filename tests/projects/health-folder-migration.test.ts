// Migration projects/0019 (GH-2): every project watched before it stays automatic (no folder, health on); the database
// refuses a folder UID of another shape.
import { readFile } from "node:fs/promises";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { findHealthFolderSettings, setRepositoryHealthFolder } from "../../modules/projects/health-folder.ts";
import { insertRepository } from "../../modules/projects/queries.ts";
import { createTestContext, TEST_START, type TestContext } from "../support/test-context.ts";

const MIGRATION = new URL("../../modules/projects/migrations/0019_add_health_folder.sql", import.meta.url);
const KEYS = ["example-org/alpha-app", "example-org/beta-app"];

/** The rollback the migration's header gives, run as written there. */
async function readRollback(): Promise<string> {
  const text = await readFile(MIGRATION, "utf8");
  const line = text.split("\n").find((candidate) => candidate.startsWith("-- Rollback:")) ?? "";
  return line.slice("-- Rollback:".length).replace(/; then$/, ";");
}

describe("migration projects/0019: health folder", () => {
  let context: TestContext;

  beforeEach(async () => {
    context = await createTestContext();
  });

  afterEach(async () => {
    await context.database.close();
  });

  it("rolls back to the 0018 shape, then keeps every watched project automatic", async () => {
    const client = context.database.client;
    await client.exec(await readRollback());
    for (const key of KEYS) {
      await client.query(
        "INSERT INTO projects.repositories (repository_key, full_name, default_branch, has_state, missing_permissions, checked_at) VALUES ($1, $1, 'main', true, '{}', now())",
        [key],
      );
    }

    await client.exec(`BEGIN; SET LOCAL search_path TO projects, public; ${await readFile(MIGRATION, "utf8")} COMMIT;`);

    const settings = await findHealthFolderSettings(context.db);
    expect(settings.ok && [...settings.value.entries()]).toEqual(KEYS.map((key) => [key, { folderUid: null, isOff: false }]));
  });

  it("refuses a folder UID of another shape", async () => {
    await insertRepository(context.db, { key: KEYS[0] ?? "", fullName: KEYS[0] ?? "", defaultBranch: "main", hasState: true, missingPermissions: [], checkedAt: TEST_START });
    const refused = await setRepositoryHealthFolder(context.db, KEYS[0] ?? "", { folderUid: "not a uid", isOff: false });
    expect(refused.ok).toBe(false);
    const settings = await findHealthFolderSettings(context.db);
    expect(settings.ok && settings.value.get(KEYS[0] ?? "")).toEqual({ folderUid: null, isOff: false });
  });
});
