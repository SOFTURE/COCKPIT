// Sets where a watched project's health is read from (GH-2), from the project's Settings tab: a Grafana folder UID set
// by hand (empty goes back to the automatic search) and whether health is off. The admin check runs first and the
// database is reached only after it; the UID's shape is checked here and again by the database.
import type { Queryable } from "@softure-ai/db";
import { HEALTH_FOLDER_UID_PATTERN, setRepositoryHealthFolder, type HealthFolderSetting } from "../../modules/projects/health-folder.ts";

export interface SetHealthFolderDependencies {
  /** Resolves the signed-in admin; throws (redirects) for anyone else. */
  readonly requireUser: () => Promise<{ readonly id: string }>;
  readonly getDb: () => Promise<Queryable>;
}

export type SetHealthFolderFailure = "folder_invalid" | "invalid" | "not_found" | "unexpected";

export type SetHealthFolderOutcome =
  | { readonly ok: true; readonly userId: string; readonly repositoryKey: string; readonly setting: HealthFolderSetting }
  | { readonly ok: false; readonly userId: string; readonly error: SetHealthFolderFailure };

function readText(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

/** `folderUid` empty means automatic; `healthOff` is `true` or `false`; `repositoryKey` is the watched repository's key. */
export async function setHealthFolder(dependencies: SetHealthFolderDependencies, formData: FormData): Promise<SetHealthFolderOutcome> {
  const user = await dependencies.requireUser();
  const repositoryKey = readText(formData, "repositoryKey").trim().toLowerCase();
  const rawOff = readText(formData, "healthOff");
  if (repositoryKey === "" || (rawOff !== "true" && rawOff !== "false")) {
    return { ok: false, userId: user.id, error: "invalid" };
  }
  const folderUid = readText(formData, "folderUid").trim();
  if (folderUid !== "" && !HEALTH_FOLDER_UID_PATTERN.test(folderUid)) {
    return { ok: false, userId: user.id, error: "folder_invalid" };
  }
  const setting: HealthFolderSetting = { folderUid: folderUid === "" ? null : folderUid, isOff: rawOff === "true" };
  const db = await dependencies.getDb();
  const set = await setRepositoryHealthFolder(db, repositoryKey, setting);
  if (!set.ok) {
    return { ok: false, userId: user.id, error: set.error === "projects.repository_not_found" ? "not_found" : "unexpected" };
  }
  return { ok: true, userId: user.id, repositoryKey, setting };
}
