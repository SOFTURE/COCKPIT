// The inbox's two tabs: "Inbox" (everything its projects still list) and "Answered earlier" (answers whose entry has
// left its project's queue), the shown one in the address (`?view=answered`). An answer stays in Answered earlier for
// a week after it was given; then the project has settled it and it no longer matters to the owner.
import { pickTab } from "../shell/pick-tab.ts";
import type { HistoryRow } from "./build-inbox.ts";

export const INBOX_VIEWS = ["inbox", "answered"] as const;

export type InboxView = (typeof INBOX_VIEWS)[number];

/** How long an answer stays in Answered earlier after it was given. */
export const ANSWERED_KEEP_DAYS = 7;

const DAY_MS = 86_400_000;

export function pickInboxView(requested: string | string[] | undefined): InboxView {
  return pickTab(INBOX_VIEWS, typeof requested === "string" ? requested : undefined, "inbox");
}

/** The address of a view's tab: the Inbox tab is the inbox's own path. */
export function getInboxViewHref(basePath: string, view: InboxView): string {
  return view === "inbox" ? basePath : `${basePath}?view=${view}`;
}

/** The answers given within the last `ANSWERED_KEEP_DAYS` days of `now` (exactly 7 days old still shows), order kept. */
export function getRecentHistory(history: readonly HistoryRow[], now: Date): HistoryRow[] {
  const oldest = now.getTime() - ANSWERED_KEEP_DAYS * DAY_MS;
  return history.filter((answer) => answer.answeredAt.getTime() >= oldest);
}
