// Answered earlier: the answers whose entry has left its project's queue, on a page of its own below the inbox
// (`/inbox/history`), opened from a quiet link in the inbox's header. An answer stays there for a week after it was
// given; then the project has settled it and it no longer matters to the owner. The inbox's old address of that list
// (`?view=answered`) redirects there.
import type { HistoryRow } from "./build-inbox.ts";

/** The page of the answers given earlier. */
export const INBOX_HISTORY_PATH = "/inbox/history";

/** How long an answer stays in Answered earlier after it was given. */
export const ANSWERED_KEEP_DAYS = 7;

const DAY_MS = 86_400_000;

/** Whether the inbox's address asks for the answered list by its old tab address (`?view=answered`). */
export function isLegacyHistoryView(requested: string | string[] | undefined): boolean {
  return requested === "answered";
}

/** The answers given within the last `ANSWERED_KEEP_DAYS` days of `now` (exactly 7 days old still shows), order kept. */
export function getRecentHistory(history: readonly HistoryRow[], now: Date): HistoryRow[] {
  const oldest = now.getTime() - ANSWERED_KEEP_DAYS * DAY_MS;
  return history.filter((answer) => answer.answeredAt.getTime() >= oldest);
}
