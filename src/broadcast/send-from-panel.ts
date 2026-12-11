// One send ordered from the panel, a message on Broadcast or a workflow run on Actions: the same rule (`sendBroadcast`)
// with the signed-in member as the sender, and a refusal turned into the form's own sentence.
import "server-only";
import { systemClock } from "@softure-ai/core";
import { createLogger } from "@softure-ai/observability";
import { getMessages } from "../../messages/index.ts";
import config from "../../softure.config.ts";
import { getDatabase } from "../database.ts";
import type { ForgeClient } from "../forge/client.ts";
import { getWakeDependencies } from "../routines/wake-access.ts";
import { getAnswererName, type Answerer } from "../team/answerer-name.ts";
import { sendBroadcast, type BroadcastContent, type BroadcastErrorCode } from "./send-broadcast.ts";

const logger = createLogger("broadcast");

/** The message key of each failure; the dictionary must hold every one, or this does not type-check. */
type BroadcastErrorKey = BroadcastErrorCode extends `broadcast.${infer Key}` ? Key : never;

/** The signed-in member who sends. */
export interface PanelSender extends Answerer {
  readonly id: string;
}

export interface PanelSend {
  readonly user: PanelSender;
  readonly client: ForgeClient | null;
  readonly broadcastId: string;
  readonly title: string;
  readonly repositoryKeys: readonly string[];
  readonly content: BroadcastContent;
  /** Whether the sender holds the admin role; only an admin runs a workflow (#318). */
  readonly isSenderAdmin: boolean;
}

export type PanelSendResult = { readonly ok: true; readonly id: string } | { readonly ok: false; readonly message: string };

/** Sends the broadcast; the refusal's sentence when it did not send. */
export async function sendFromPanel(send: PanelSend): Promise<PanelSendResult> {
  const copy = getMessages(config.locale).broadcast;
  const { db } = await getDatabase();
  const result = await sendBroadcast({
    db,
    client: send.client,
    clock: systemClock,
    id: send.broadcastId,
    title: send.title,
    ...send.content,
    repositoryKeys: send.repositoryKeys,
    sentBy: send.user.id,
    sentByName: getAnswererName(send.user),
    origin: "panel",
    originClient: null,
    wake: await getWakeDependencies(),
    isSenderAdmin: send.isSenderAdmin,
  });
  if (!result.ok) {
    logger.warn("broadcast refused", { user_id: send.user.id, broadcast: send.broadcastId, code: result.error });
    // Every code starts with `broadcast.` (BroadcastErrorCode).
    const key = result.error.slice("broadcast.".length) as BroadcastErrorKey;
    return { ok: false, message: copy.errors[key] };
  }
  return { ok: true, id: result.value.id };
}
