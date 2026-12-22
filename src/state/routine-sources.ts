// The owner-queue entries the package-update routine records in `context/workflow.json` (routines/package-updates.md of
// @softure-ai/skills): its owner steps, and the packages it holds for the owner's decision.
export const ROUTINE_OWNER_STEPS_SOURCE = "context/workflow.json#routines.packageUpdates.ownerSteps";
export const ROUTINE_HOLD_SOURCE = "context/workflow.json#routines.packageUpdates.hold";

/**
 * Whether the project keeps the entry as it is after a "later" (the routine's contract): once that answer's issue is
 * closed, the entry waits for another answer, unlike a roadmap entry, which "later" moves out of the queue.
 */
export function isKeptAfterLater(source: string): boolean {
  return source === ROUTINE_OWNER_STEPS_SOURCE || source === ROUTINE_HOLD_SOURCE;
}
