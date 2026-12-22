"use server";

// The broadcast screen's actions (CV-1): send one message broadcast to the picked projects, retry one project's send,
// and delete a broadcast from COCKPIT's history. Retry and delete serve workflow runs (Actions) too: both are one table.
// Each checks the signed-in member first; a teammate retries and deletes only the broadcasts they sent, an admin any.
import { ADMIN_ROLE } from "@softure-ai/auth";
import { hasRole, requireUser } from "@softure-ai/auth/next";
import { systemClock } from "@softure-ai/core";
import { createLogger } from "@softure-ai/observability";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getMessages } from "../../../messages/index.ts";
import config from "../../../softure.config.ts";
import type { BroadcastFormState } from "../../../src/broadcast/broadcast-form-state.ts";
import { MAX_BODY_LENGTH, MAX_TITLE_LENGTH } from "../../../src/broadcast/broadcast-limits.ts";
import { ACTIONS_PAGE, BROADCAST_PAGE, getBroadcastPath } from "../../../src/broadcast/broadcast-path.ts";
import { deleteBroadcast } from "../../../modules/projects/broadcasts.ts";
import { getBroadcastDeleteScope } from "../../../src/broadcast/broadcast-delete-scope.ts";
import { retryBroadcastSend } from "../../../src/broadcast/send-broadcast.ts";
import { sendFromPanel } from "../../../src/broadcast/send-from-panel.ts";
import { getDatabase } from "../../../src/database.ts";
import { getForgeClient } from "../../../src/projects/forge-access.ts";
import { getWakeDependencies } from "../../../src/routines/wake-access.ts";

const broadcastFormSchema = z.object({
  broadcastId: z.uuid(),
  // Longer text is refused by the rule with its own message.
  title: z.string().max(MAX_TITLE_LENGTH * 2),
  body: z.string().max(MAX_BODY_LENGTH * 2),
  projects: z.array(z.string().min(1).max(200)).max(500),
});

const retryFormSchema = z.object({ broadcastId: z.uuid(), repository: z.string().min(1).max(200) });

const deleteFormSchema = z.object({ broadcastId: z.uuid() });

const logger = createLogger("broadcast");

/** Sends one message broadcast; a workflow run is sent from Actions (`app/(app)/actions/actions.ts`). */
export async function sendBroadcastAction(_previous: BroadcastFormState, formData: FormData): Promise<BroadcastFormState> {
  const user = await requireUser();
  const copy = getMessages(config.locale).broadcast;
  const parsed = broadcastFormSchema.safeParse({
    broadcastId: formData.get("broadcastId"),
    title: formData.get("title"),
    body: formData.get("body"),
    projects: formData.getAll("project"),
  });
  if (!parsed.success) {
    return { status: "failed", message: copy.errors.invalid_request };
  }
  const result = await sendFromPanel({
    user,
    client: getForgeClient(),
    broadcastId: parsed.data.broadcastId,
    title: parsed.data.title,
    repositoryKeys: parsed.data.projects,
    content: { kind: "issue", body: parsed.data.body },
    // A message is every member's; only a workflow run needs the admin role (#318).
    isSenderAdmin: false,
  });
  if (!result.ok) {
    return { status: "failed", message: result.message };
  }
  revalidatePath(BROADCAST_PAGE, "layout");
  redirect(getBroadcastPath("issue", result.id));
}

export async function retryBroadcastSendAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const parsed = retryFormSchema.safeParse({ broadcastId: formData.get("broadcastId"), repository: formData.get("repository") });
  if (!parsed.success) {
    return;
  }
  const { db } = await getDatabase();
  const result = await retryBroadcastSend({
    db,
    client: getForgeClient(),
    clock: systemClock,
    broadcastId: parsed.data.broadcastId,
    repositoryKey: parsed.data.repository,
    actor: { userId: user.id, isAdmin: await hasRole(ADMIN_ROLE) },
    wake: await getWakeDependencies(),
  });
  if (!result.ok && result.error === "broadcast.storage_failed") {
    logger.error("broadcast retry failed", { user_id: user.id, broadcast: parsed.data.broadcastId, code: result.error });
    throw new Error(`retryBroadcastSendAction: retrying a broadcast send failed (${result.error})`);
  }
  if (!result.ok) {
    // No forge token, a broadcast or project the page no longer matches, another member's broadcast for a teammate or a
    // project no longer watched (the page hides Retry in both): the send stays as it was.
    logger.warn("broadcast retry refused", {
      user_id: user.id,
      broadcast: parsed.data.broadcastId,
      repository: parsed.data.repository,
      code: result.error,
    });
  }
  // A failed retry keeps its new reason on the send; the page shows it.
  revalidatePath(`${BROADCAST_PAGE}/${parsed.data.broadcastId}`);
  revalidatePath(`${ACTIONS_PAGE}/${parsed.data.broadcastId}`);
}

/** Removes one broadcast and its sends from COCKPIT, when the member sent it or is an admin; the issues it created stay. */
export async function deleteBroadcastAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const parsed = deleteFormSchema.safeParse({ broadcastId: formData.get("broadcastId") });
  if (!parsed.success) {
    return;
  }
  const { db } = await getDatabase();
  const scope = getBroadcastDeleteScope({ userId: user.id, isAdmin: await hasRole(ADMIN_ROLE) });
  const result = await deleteBroadcast(db, parsed.data.broadcastId, scope);
  if (!result.ok) {
    logger.error("broadcast delete failed", { user_id: user.id, broadcast: parsed.data.broadcastId, code: result.error });
    throw new Error(`deleteBroadcastAction: deleting broadcast ${parsed.data.broadcastId} failed (${result.error})`);
  }
  logger.info("broadcast deleted", { user_id: user.id, broadcast: parsed.data.broadcastId, deleted: result.value, scope: scope.kind });
  // An id already gone (a second click, another tab) or another member's broadcast for a teammate leaves nothing to do;
  // the list refreshes either way.
  revalidatePath(BROADCAST_PAGE, "layout");
  revalidatePath(ACTIONS_PAGE, "layout");
}
