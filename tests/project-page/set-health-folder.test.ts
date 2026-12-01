// GH-2: an admin sets where a project's health is read from on its Settings tab: a folder UID (empty: automatic) and
// whether health is off. The admin check comes first; a malformed UID is refused with its own code.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { findHealthFolderSetting } from "../../modules/projects/health-folder.ts";
import { insertRepository } from "../../modules/projects/queries.ts";
import { setHealthFolder, type SetHealthFolderDependencies } from "../../src/project-page/set-health-folder.ts";
import { createTestContext, TEST_START, type TestContext } from "../support/test-context.ts";

const KEY = "example-org/omega-app";

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    data.set(name, value);
  }
  return data;
}

async function readSetting(context: TestContext) {
  const setting = await findHealthFolderSetting(context.db, KEY);
  return setting.ok ? setting.value : undefined;
}

describe("setHealthFolder", () => {
  let context: TestContext;
  let dependencies: SetHealthFolderDependencies;

  beforeEach(async () => {
    context = await createTestContext();
    dependencies = { requireUser: () => Promise.resolve({ id: "admin-1" }), getDb: () => Promise.resolve(context.db) };
    const added = await insertRepository(context.db, { key: KEY, fullName: KEY, defaultBranch: "main", hasState: true, missingPermissions: [], checkedAt: TEST_START });
    if (!added.ok) {
      throw new Error("setHealthFolder test: seeding failed");
    }
  });

  afterEach(async () => {
    await context.database.close();
  });

  it("refuses anyone but an admin before reaching the database", async () => {
    let wasDatabaseReached = false;
    const notAdmin: SetHealthFolderDependencies = {
      requireUser: () => Promise.reject(new Error("NEXT_REDIRECT /")),
      getDb: () => {
        wasDatabaseReached = true;
        return Promise.resolve(context.db);
      },
    };
    await expect(setHealthFolder(notAdmin, form({ repositoryKey: KEY, folderUid: "omega-alerts", healthOff: "false" }))).rejects.toThrow("NEXT_REDIRECT /");
    expect(wasDatabaseReached).toBe(false);
    expect(await readSetting(context)).toEqual({ folderUid: null, isOff: false });
  });

  it("stores a valid folder UID, trimmed, for the project's key in any case", async () => {
    const result = await setHealthFolder(dependencies, form({ repositoryKey: "Example-Org/Omega-App", folderUid: " Omega_alerts-2 ", healthOff: "false" }));
    expect(result).toEqual({ ok: true, userId: "admin-1", repositoryKey: KEY, setting: { folderUid: "Omega_alerts-2", isOff: false } });
    expect(await readSetting(context)).toEqual({ folderUid: "Omega_alerts-2", isOff: false });
  });

  it("goes back to automatic when the field is cleared, and turns health off keeping the folder", async () => {
    await setHealthFolder(dependencies, form({ repositoryKey: KEY, folderUid: "omega-alerts", healthOff: "false" }));
    await setHealthFolder(dependencies, form({ repositoryKey: KEY, folderUid: "omega-alerts", healthOff: "true" }));
    expect(await readSetting(context)).toEqual({ folderUid: "omega-alerts", isOff: true });
    await setHealthFolder(dependencies, form({ repositoryKey: KEY, folderUid: "", healthOff: "false" }));
    expect(await readSetting(context)).toEqual({ folderUid: null, isOff: false });
  });

  it("refuses a UID of another shape with its own code and keeps the stored folder", async () => {
    await setHealthFolder(dependencies, form({ repositoryKey: KEY, folderUid: "omega-alerts", healthOff: "false" }));
    for (const folderUid of ["omega alerts", "omega/alerts", "omega-\u0105lerts", "a".repeat(41)]) {
      expect(await setHealthFolder(dependencies, form({ repositoryKey: KEY, folderUid, healthOff: "false" }))).toEqual({ ok: false, userId: "admin-1", error: "folder_invalid" });
    }
    expect(await setHealthFolder(dependencies, form({ repositoryKey: KEY, folderUid: "a".repeat(40), healthOff: "false" }))).toMatchObject({ ok: true });
    expect(await readSetting(context)).toEqual({ folderUid: "a".repeat(40), isOff: false });
  });

  it("refuses a malformed request or a project no longer watched", async () => {
    expect(await setHealthFolder(dependencies, form({ repositoryKey: "", folderUid: "", healthOff: "false" }))).toEqual({ ok: false, userId: "admin-1", error: "invalid" });
    expect(await setHealthFolder(dependencies, form({ repositoryKey: KEY, folderUid: "", healthOff: "maybe" }))).toEqual({ ok: false, userId: "admin-1", error: "invalid" });
    expect(await setHealthFolder(dependencies, form({ repositoryKey: "example-org/gone-app", folderUid: "", healthOff: "true" }))).toEqual({ ok: false, userId: "admin-1", error: "not_found" });
    expect(await readSetting(context)).toEqual({ folderUid: null, isOff: false });
  });
});
