// The assistant's broadcast through the panel's rule, named after the token's account and marked as ordered over MCP
// with the calling client's name (CT-40, CT-41).
import { err, ok, type Clock, type Result } from "@softure-ai/core";
import type { Queryable } from "@softure-ai/db";
import { findSends, type StoredSend } from "../../modules/projects/broadcasts.ts";
import { sendBroadcast, type BroadcastErrorCode } from "../broadcast/send-broadcast.ts";
import type { ForgeClient } from "../forge/client.ts";
import type { WakeDependencies } from "../routines/wake-issue.ts";
import { findAnswererName } from "../team/members.ts";
import type { BroadcastRequest } from "./broadcast-tool.ts";

export interface SendBroadcastAsAccountOptions {
  readonly db: Queryable;
  readonly client: ForgeClient | null;
  readonly clock: Clock;
  readonly request: BroadcastRequest;
  /** Fires each project's routines once its issue exists (CT-10). */
  readonly wake?: WakeDependencies | null;
}

/** Looks up who the token's account is, sends, then reads each project's send; an unreadable account sends nothing. */
export async function sendBroadcastAsAccount(
  options: SendBroadcastAsAccountOptions,
): Promise<Result<{ id: string; sends: readonly StoredSend[] }, BroadcastErrorCode>> {
  const { db, client, clock, request } = options;
  const name = await findAnswererName(db, request.userId);
  if (!name.ok) {
    return err("broadcast.storage_failed");
  }
  const sent = await sendBroadcast({
    db,
    client,
    clock,
    id: request.id,
    title: request.title,
    body: request.body,
    repositoryKeys: request.repositoryKeys,
    sentBy: request.userId,
    sentByName: name.value,
    origin: "mcp",
    originClient: request.clientName,
    wake: options.wake ?? null,
  });
  if (!sent.ok) {
    return sent;
  }
  const sends = await findSends(db, sent.value.id);
  return sends.ok ? ok({ id: sent.value.id, sends: sends.value }) : err("broadcast.storage_failed");
}
