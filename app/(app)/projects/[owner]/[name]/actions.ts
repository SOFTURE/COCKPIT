"use server";

// The project page's own actions: the Settings tab puts the project into one of the owner's groups (CT-31; grouping is
// the admin's, as on the Settings screen) and sets where its health is read from (GH-2, the admin's too), and the
// Error tab asks a broken project to fix itself (RP-2; every signed-in member, as with Promote: the same single write).
import { requireUser } from "@softure-ai/auth/next";
import { createLogger } from "@softure-ai/observability";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fillMessage, getMessages } from "../../../../../messages/index.ts";
import config from "../../../../../softure.config.ts";
import { getDatabase } from "../../../../../src/database.ts";
import type { ProjectGroupSaveResult } from "../../../../../src/project-page/project-group-select.tsx";
import { setProjectGroup } from "../../../../../src/project-page/set-project-group.ts";
import { setHealthFolder } from "../../../../../src/project-page/set-health-folder.ts";
import { loadInbox } from "../../../../../src/inbox/load-inbox.ts";
import { loadOverview } from "../../../../../src/overview/load-overview.ts";
import { buildErrorReasons } from "../../../../../src/project-page/error-reasons.ts";
import { loadProjectPage } from "../../../../../src/project-page/load-project-page.ts";
import { repairAndWake, type RepairErrorCode } from "../../../../../src/project-page/repair-issue.ts";
import { getForgeClient } from "../../../../../src/projects/forge-access.ts";
import { loadWatchedRepositories } from "../../../../../src/projects/load-repositories.ts";
import { getWakeDependencies } from "../../../../../src/routines/wake-access.ts";
import { requireAdmin } from "../../../../../src/security/require-admin.ts";
import type { IssueFormState } from "../../../../../src/shell/issue-form-state.ts";
import { getAnswererName } from "../../../../../src/team/answerer-name.ts";

const logger = createLogger("project-page");

/** Puts a watched project (`repositoryKey`) into a group (`groupId`), or into No group when `groupId` is empty. */
export async function setProjectGroupAction(formData: FormData): Promise<ProjectGroupSaveResult> {
  const result = await setProjectGroup({ requireUser: requireAdmin, getDb: async () => (await getDatabase()).db }, formData);
  if (!result.ok) {
    logger.warn("setting a project's group refused", { user_id: result.userId, code: result.error });
    const errors = getMessages(config.locale).projectSettings.errors;
    return { ok: false, message: result.error === "unexpected" ? errors.unexpected : errors.not_found };
  }
  logger.info("project group set", { user_id: result.userId, repository: result.repositoryKey, group_id: result.groupId });
  // Every grouped surface (projects list, sidebar, pickers) reads the group on its next render.
  revalidatePath("/", "layout");
  return { ok: true, message: "" };
}

/** Sets where a watched project's health is read from (GH-2): a folder UID (empty: automatic) and whether it is off. */
export async function setHealthFolderAction(formData: FormData): Promise<ProjectGroupSaveResult> {
  const result = await setHealthFolder({ requireUser: requireAdmin, getDb: async () => (await getDatabase()).db }, formData);
  if (!result.ok) {
    logger.warn("setting a project's health folder refused", { user_id: result.userId, code: result.error });
    return { ok: false, message: getMessages(config.locale).projectSettings.health.errors[result.error] };
  }
  logger.info("project health folder set", {
    user_id: result.userId,
    repository: result.repositoryKey,
    folder_uid: result.setting.folderUid,
    health_off: result.setting.isOff,
  });
  revalidatePath("/projects/[owner]/[name]", "page");
  return { ok: true, message: "" };
}

const repairFormSchema = z.object({ repositoryKey: z.string().min(1).max(200) });

/** The promote's message key of each forge answer; the dictionary must hold every one, or this does not type-check. */
type RepairForgeKey<Code = Exclude<RepairErrorCode, "repair.not_broken">> = Code extends `repair.${infer Key}` ? Key : never;

/** The words of a refused repair: its own for a project no longer broken, the promote's for the forge's answers. */
function getRepairError(code: RepairErrorCode): string {
  const messages = getMessages(config.locale);
  if (code === "repair.not_broken") {
    return messages.projectPage.errorTab.repair.errors.not_broken;
  }
  // Every other code names the same forge answer as a promotion's (`repair.<key>` ↔ `promote.<key>`).
  const key = code.slice("repair.".length) as RepairForgeKey;
  return messages.roadmapView.promote.errors[key];
}

/**
 * Asks a broken project to fix itself: one cockpit issue that names why it is broken, then its routines fire. The
 * reasons are computed again here from the project's row, never taken from the form, so a page left open on a project
 * that has recovered sends nothing.
 */
export async function askRepairAction(_previous: IssueFormState, formData: FormData): Promise<IssueFormState> {
  const user = await requireUser();
  const copy = getMessages(config.locale).projectPage.errorTab.repair;
  const parsed = repairFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { status: "failed", message: copy.errors.invalid_request };
  }
  const repository = (await loadWatchedRepositories()).find((candidate) => candidate.key === parsed.data.repositoryKey);
  if (repository === undefined) {
    return { status: "failed", message: copy.errors.not_broken };
  }
  const [page, overview] = await Promise.all([loadProjectPage(repository), loadInbox().then(loadOverview)]);
  const row = overview.rows.find((candidate) => candidate.key === repository.key);
  const reasons = row === undefined ? [] : buildErrorReasons(row, page.failure);
  const result = await repairAndWake({ client: getForgeClient(), getWake: getWakeDependencies }, { repository, reasons, requestedByName: getAnswererName(user) });
  if (!result.ok) {
    logger.warn("asking a project to repair itself refused", { user_id: user.id, repository: repository.key, code: result.error });
    return { status: "failed", message: getRepairError(result.error) };
  }
  const { repair } = result.value;
  logger.info("repair issue asked", { user_id: user.id, repository: repository.key, issue: repair.number, already_asked: repair.alreadyAsked });
  revalidatePath(`/projects/${repository.fullName}`);
  return {
    status: "sent",
    message: fillMessage(repair.alreadyAsked ? copy.alreadySent : copy.sentNow, { number: repair.number }),
    issueUrl: repair.url,
    issueNumber: repair.number,
  };
}
