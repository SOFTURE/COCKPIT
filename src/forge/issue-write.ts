// What every one-issue write COCKPIT makes on a press shares (a promotion, a repair): the presses of one key run one
// after another in this process, and a forge failure maps to one word the screen explains.
import type { ForgeReadFailure } from "./client.ts";

/** Why a forge call of an issue write failed, as the screens name it. */
export type IssueWriteFailure = "forge_refused" | "forge_unauthorized" | "forge_rate_limited" | "forge_unavailable";

export function toIssueWriteFailure(failure: ForgeReadFailure): IssueWriteFailure {
  switch (failure.kind) {
    case "not_found":
    case "refused":
      // A repository the token no longer reaches answers like a missing one.
      return "forge_refused";
    case "unauthorized":
      return "forge_unauthorized";
    case "rate_limited":
      return "forge_rate_limited";
    case "invalid_answer":
    case "unavailable":
      return "forge_unavailable";
  }
}

const inFlight = new Map<string, Promise<unknown>>();

/**
 * Runs `task` after every earlier task of the same key: two presses of one write never create two issues. The queue
 * lives in this process, which holds while the app runs as one server process; more processes need a claim in the
 * database, as answers and broadcasts have.
 */
export async function serializeIssueWrite<T>(key: string, task: () => Promise<T>): Promise<T> {
  const previous = inFlight.get(key) ?? Promise.resolve();
  const current = previous.then(task, task);
  inFlight.set(key, current);
  try {
    return await current;
  } finally {
    if (inFlight.get(key) === current) {
      inFlight.delete(key);
    }
  }
}
