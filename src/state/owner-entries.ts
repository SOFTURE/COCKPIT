// The stored owner-queue entries the owner can act on now: the one rule the inbox, the answers, the overview and the
// roadmap cards share. Left out are the entries that only say work waits for a release (`release-status.ts`), and the
// steps that can be done only after a release while the state shows their items unreleased. A step is held only on such
// evidence: one the state says nothing about is shown, because a step nobody sees is worse than one shown early.
import { z } from "zod";
import { AFTER_RELEASE_PATTERN_PL, BEFORE_RELEASE_PATTERN_PL, NEXT_ACTION_PATTERN_PL } from "./pl/release-phrases.ts";
import { findItemIds, getAwaitingRelease, isReleaseStatus, isStateReleased } from "./release-status.ts";
import type { OwnerQueueEntry } from "./state-schema.ts";
import { getStoredEntries } from "./stored-entries.ts";

const AFTER_RELEASE_PATTERN =
  /\b(?:after|once) (?:(?:a|the|its|this|that|next|each|every) ){0,2}(?:release|deploy|deployment)\b|\bpost-(?:release|deploy)\b|\b(?:once|when|after) (?:it is |it's )?(?:released|deployed)\b/i;
const BEFORE_RELEASE_PATTERN = /\bbefore (?:(?:a|the|its|this|that|next) ){0,2}(?:release|deploy|deployment)\b/i;
/** The mark of a step for after its release, wherever the text carries it: `(after release)`, `[after release]`. */
const AFTER_RELEASE_MARK_PATTERN = /[([]\s?after (?:the )?release\s?[)\]]/i;
/** Where the first action ends and another one starts. */
const NEXT_ACTION_PATTERN = /;|\.\s|, then |,? and then /i;

function getFirstAction(text: string): string {
  const [first = ""] = text.split(NEXT_ACTION_PATTERN);
  return first.split(NEXT_ACTION_PATTERN_PL)[0] ?? first;
}

/** Whether the entry's first action can only be done after a release: later actions do not hold back one due now. */
export function isAfterRelease(entry: Pick<OwnerQueueEntry, "kind" | "text">): boolean {
  if (entry.kind !== "step" && entry.kind !== "secret") {
    return false;
  }
  if (AFTER_RELEASE_MARK_PATTERN.test(entry.text)) {
    return true;
  }
  const first = getFirstAction(entry.text);
  const isAfter = AFTER_RELEASE_PATTERN.test(first) || AFTER_RELEASE_PATTERN_PL.test(first);
  return isAfter && !BEFORE_RELEASE_PATTERN.test(first) && !BEFORE_RELEASE_PATTERN_PL.test(first);
}

const itemsSchema = z.array(z.unknown()).catch([]);
const roadmapsSchema = z.object({
  active_roadmap: z.object({ items: itemsSchema }).nullable().catch(null),
  queued: z.array(z.object({ items: itemsSchema })).catch([]),
});
const rowSchema = z.object({ id: z.string(), status: z.string() });
// A blocked item may wait for the very step that names it, so it never holds one back (as `unbuilt_items` of
// context_state.py reads it).
const NOT_UNBUILT_STATUSES = new Set(["done", "done_code", "dropped", "carried", "blocked"]);

/** The items the state lists as still to be built. */
function getUnbuiltItems(state: unknown): string[] {
  const parsed = roadmapsSchema.safeParse(state);
  if (!parsed.success) {
    return [];
  }
  return [parsed.data.active_roadmap, ...parsed.data.queued].flatMap((roadmap) =>
    (roadmap?.items ?? []).flatMap((value) => {
      const row = rowSchema.safeParse(value);
      return row.success && !NOT_UNBUILT_STATUSES.has(row.data.status) ? [row.data.id] : [];
    }),
  );
}

/** A roadmap closed before its release: its steps stay in the queue until that release is recorded. */
function isFromClosedRoadmap(source: string): boolean {
  return source.startsWith("context/foundation/archive/");
}

/**
 * The entries of a stored state for the owner now. `deployedAt` is when the release in production was published
 * (`getDeployedAt`); null when that is not known, so only the project's own state can release a held step.
 */
export function getActionableEntries(state: unknown, deployedAt: string | null): OwnerQueueEntry[] {
  const entries = getStoredEntries(state).filter((entry) => !isReleaseStatus(entry));
  const isReleased = isStateReleased(state, deployedAt);
  const unbuilt = getUnbuiltItems(state);
  const unreleased = new Set([...unbuilt, ...(isReleased ? [] : (getAwaitingRelease(state)?.items ?? []))]);
  const isHeld = (entry: OwnerQueueEntry): boolean => {
    // Schema 5 holds an `after_release` step back itself, so one in the queue has its release.
    if (entry.after_release === true || !isAfterRelease(entry)) {
      return false;
    }
    if (!isReleased && isFromClosedRoadmap(entry.source)) {
      return true;
    }
    const named = [...(entry.item === null ? [] : [entry.item]), ...findItemIds(entry.text)];
    if (named.length > 0) {
      return named.some((id) => unreleased.has(id));
    }
    // A step that names no item waits for whatever its own roadmap still has to release.
    return !isReleased && getAwaitingRelease(state, entry.source.split("#")[0] ?? entry.source) !== null;
  };
  return entries.filter((entry) => !isHeld(entry));
}
