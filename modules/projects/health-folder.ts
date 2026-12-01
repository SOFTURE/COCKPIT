// Where a watched project's health is read from, as an admin set it on the project's Settings (GH-2): a Grafana folder
// UID that wins over the rules file and the repository name, and whether health is off for the project.
import { err, errorLogLabel, ok, safeError, type CoreErrorCode, type Err, type Result } from "@softure-ai/core";
import { createLogger } from "@softure-ai/observability";
import type { Queryable } from "@softure-ai/db";
import { eq } from "drizzle-orm";
import { repositories } from "./schema.ts";

/** A folder UID: letters, digits, `-` and `_`, at most 40 (the database checks the same shape). */
export const HEALTH_FOLDER_UID_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;

export interface HealthFolderSetting {
  /** Null while the folder is found automatically (rules file, then repository name). */
  readonly folderUid: string | null;
  /** Off wins over the folder; turning health back on keeps the folder set by hand. */
  readonly isOff: boolean;
}

export const AUTOMATIC_HEALTH_FOLDER: HealthFolderSetting = { folderUid: null, isOff: false };

export type SetHealthFolderError = "projects.repository_not_found" | CoreErrorCode;

const COLUMNS = { key: repositories.repositoryKey, folderUid: repositories.healthFolderUid, isOff: repositories.isHealthOff };

/** Every watched repository's setting by its key. */
export async function findHealthFolderSettings(db: Queryable): Promise<Result<ReadonlyMap<string, HealthFolderSetting>>> {
  try {
    const rows = await db.select(COLUMNS).from(repositories);
    return ok(new Map(rows.map(({ key, folderUid, isOff }) => [key, { folderUid, isOff }])));
  } catch (error) {
    return fail("listing the health folder settings", error);
  }
}

/** One repository's setting; a repository not watched reads automatic. */
export async function findHealthFolderSetting(db: Queryable, repositoryKey: string): Promise<Result<HealthFolderSetting>> {
  try {
    const [row] = await db.select(COLUMNS).from(repositories).where(eq(repositories.repositoryKey, repositoryKey));
    return ok(row === undefined ? AUTOMATIC_HEALTH_FOLDER : { folderUid: row.folderUid, isOff: row.isOff });
  } catch (error) {
    return fail("reading a health folder setting", error);
  }
}

export async function setRepositoryHealthFolder(
  db: Queryable,
  repositoryKey: string,
  setting: HealthFolderSetting,
): Promise<Result<void, SetHealthFolderError>> {
  try {
    const rows = await db
      .update(repositories)
      .set({ healthFolderUid: setting.folderUid, isHealthOff: setting.isOff })
      .where(eq(repositories.repositoryKey, repositoryKey))
      .returning({ id: repositories.id });
    return rows.length === 0 ? err("projects.repository_not_found") : ok(undefined);
  } catch (error) {
    return fail("setting a repository's health folder", error);
  }
}

const logger = createLogger("projects");

function fail(operation: string, error: unknown): Err<CoreErrorCode> {
  // The label names the error class and its safe code, never its text (a database error can hold the values).
  logger.error("storage call failed", { operation, error: errorLogLabel(error) });
  return safeError(error);
}
