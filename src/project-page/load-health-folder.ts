// One watched project's health folder setting for its Settings tab (GH-2).
import "server-only";
import { findHealthFolderSetting, type HealthFolderSetting } from "../../modules/projects/health-folder.ts";
import { getDatabase } from "../database.ts";

export async function loadHealthFolderSetting(key: string): Promise<HealthFolderSetting> {
  const { db } = await getDatabase();
  const setting = await findHealthFolderSetting(db, key);
  if (!setting.ok) {
    throw new Error(`loadHealthFolderSetting: reading the health folder setting of ${key} failed`);
  }
  return setting.value;
}
