// The assistant's retry of one project's send through the panel's rule, as the token's account: the rule needs to know
// whether the account sent the broadcast or holds admin (#319), so the account's roles are read first.
import type { AuthContext } from "@softure-ai/auth/server";
import { err, type Result } from "@softure-ai/core";
import { retryBroadcastSend, type BroadcastErrorCode, type SendOutcome } from "../broadcast/send-broadcast.ts";
import type { ForgeClient } from "../forge/client.ts";
import type { WakeDependencies } from "../routines/wake-issue.ts";
import { findIsAdmin } from "../team/members.ts";
import type { AccountRetryRequest } from "./broadcast-tool.ts";

export interface RetryAsAccountOptions {
  readonly context: AuthContext;
  readonly client: ForgeClient | null;
  readonly request: AccountRetryRequest;
  /** Fires the project's routines once its issue exists (CT-10). */
  readonly wake?: WakeDependencies | null;
}

/** Reads whether the account is an admin, then retries; an account that no longer exists retries nothing. */
export async function retryAsAccount(options: RetryAsAccountOptions): Promise<Result<SendOutcome, BroadcastErrorCode>> {
  const { context, client, request } = options;
  const isAdmin = await findIsAdmin(context, request.userId);
  if (!isAdmin.ok) {
    return err(isAdmin.error === "team.member_not_found" ? "broadcast.retry_not_allowed" : "broadcast.storage_failed");
  }
  return retryBroadcastSend({
    db: context.db,
    client,
    clock: context.clock,
    broadcastId: request.broadcastId,
    repositoryKey: request.repositoryKey,
    actor: { userId: request.userId, isAdmin: isAdmin.value },
    wake: options.wake ?? null,
  });
}
