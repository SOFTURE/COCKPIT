// The owner-queue entries whose project keeps them as they are after some answers, by the `source` the skills write
// (@softure-ai/skills: routines/package-updates.md, and `_owner_entries` of context_state.py).
import type { Answer } from "../inbox/answer-marker.ts";

/** The package-update routine's owner steps, and the packages it holds for the owner's decision. */
export const ROUTINE_OWNER_STEPS_SOURCE = "context/workflow.json#routines.packageUpdates.ownerSteps";
export const ROUTINE_HOLD_SOURCE = "context/workflow.json#routines.packageUpdates.hold";

/**
 * An entry the state derives from a roadmap's rows (merged work that waits for a release word, or for an owner step). No
 * checkbox stands behind it, so nobody can tick it: it stays, with the same text, until its rows change.
 */
export function isDerivedFromRows(source: string): boolean {
  return source.endsWith("#At a glance");
}

/**
 * Whether the project keeps the entry as it is after this answer: once the answer's issue is closed the entry waits for
 * another one, unlike an entry the answer takes out of the queue.
 */
export function isKeptAfter(source: string, answer: Answer): boolean {
  if (isDerivedFromRows(source)) {
    return answer !== "yes";
  }
  return answer === "later" && (source === ROUTINE_OWNER_STEPS_SOURCE || source === ROUTINE_HOLD_SOURCE);
}
