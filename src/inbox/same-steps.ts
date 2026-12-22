// Owner steps with the same content in one project are one action of the owner (cockpit #370): the inbox shows them as
// one entry that lists its items, and one answer settles them all. Words and decisions are never merged: the same
// words about two items can deserve two answers.
import type { OwnerQueueEntry } from "../state/state-schema.ts";
import { getActionText, splitTrailingItems } from "./entry-summary.ts";

function normalize(text: string | undefined): string {
  return (text ?? "").replace(/\s+/g, " ").trim().replace(/\.$/, "").toLowerCase();
}

/** What two steps must share to be one action; null for an entry that is never merged. */
export function getSameStepKey(entry: OwnerQueueEntry): string | null {
  if (entry.kind !== "step" && entry.kind !== "secret") {
    return null;
  }
  return JSON.stringify([
    entry.kind,
    normalize(getActionText(entry.text, entry.item)),
    normalize(entry.title),
    normalize(entry.what),
    (entry.steps ?? []).map(normalize),
  ]);
}

/** Every item the entries belong to, in order, each once: their own and those a text lists at its end. */
export function getEntryItems(entries: readonly OwnerQueueEntry[]): string[] {
  return [...new Set(entries.flatMap((entry) => [...(entry.item === null ? [] : [entry.item]), ...splitTrailingItems(entry.text).items]))];
}
