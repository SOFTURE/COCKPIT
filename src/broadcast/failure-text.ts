import type { AppMessages } from "../../messages/index.ts";
import type { BroadcastView, SendView } from "./build-broadcast-view.ts";

export type FailureCopy = Pick<AppMessages["broadcast"], "failures" | "dispatchRefused">;

/** Why a send failed, in words; a refused dispatch needs another permission than a refused issue. */
export function getFailureText(copy: FailureCopy, send: Pick<SendView, "failure">, kind: BroadcastView["kind"]): string | null {
  if (send.failure === null) {
    return null;
  }
  return kind === "workflow" && send.failure === "forge_refused" ? copy.dispatchRefused : copy.failures[send.failure];
}
