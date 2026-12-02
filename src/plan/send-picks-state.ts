// What a send of the Board's picks (PL-3) answers: one result per pick with the words to show, or why nothing ran.
import type { PickRef } from "./plan-picks.ts";

export type PickSendRow =
  | { readonly key: string; readonly status: "sent" | "already_sent"; readonly message: string; readonly issueUrl: string }
  | { readonly key: string; readonly status: "failed"; readonly message: string };

export type SendPicksState = { readonly status: "done"; readonly results: readonly PickSendRow[] } | { readonly status: "failed"; readonly message: string };

/** The server action that sends picks, as the page passes it. */
export type SendPicksAction = (picks: readonly PickRef[]) => Promise<SendPicksState>;
