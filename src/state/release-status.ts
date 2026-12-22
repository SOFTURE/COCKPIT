// What a project's state says about work merged and waiting for a release, and whether that release is deployed. Such
// work is the project's status, never an entry to answer (cockpit #370): the owner orders a release when an app has
// enough changes worth shipping. Read from `release_pending` (state schema 5), from the entry an older `context_state.py`
// derives (`release: <IDs> merged and waiting for a release`) and from `done_code` rows a state lists.
import { z } from "zod";
import type { StoredAdapterRead } from "../../modules/adapters/reads.ts";
import type { StoredForgeFacts } from "../../modules/overview/facts.ts";
import { getDeployView } from "../adapters/deploy/deploy-view.ts";
import { RELEASE_ORDER_PATTERN_PL, RELEASE_WAIT_PATTERN_PL } from "./pl/release-phrases.ts";
import type { OwnerQueueEntry } from "./state-schema.ts";
import { getStoredEntries } from "./stored-entries.ts";

/** A roadmap item id (`CT-10`). */
const ITEM_ID_PATTERN = /\b[A-Z][A-Z0-9]*-\d+\b/g;
// The text comes from a watched repository, at any length: no pattern here starts with an unbounded run.
const RELEASE_LEAD_PATTERN = /^(?:release\s?:|\*{0,2}[A-Z][A-Z0-9]{0,15}-\d+)/i;
const RELEASE_WAIT_PATTERN = /\b(?:wait|waits|waiting) for (?:a|the|its|the next) release\.?$/i;
/** A hand-written order to ship everything, which repeats what the merged rows already say. */
const RELEASE_ORDER_PATTERN = /^release and deploy\b/i;

/** The item ids a text names, in their order, each once. */
export function findItemIds(text: string): string[] {
  return [...new Set(text.match(ITEM_ID_PATTERN) ?? [])];
}

/** Whether the entry only says that merged work waits for a release: a word or a decision, never a step. */
export function isReleaseStatus(entry: Pick<OwnerQueueEntry, "kind" | "text">): boolean {
  if (entry.kind !== "word" && entry.kind !== "decision") {
    return false;
  }
  const text = entry.text.trim();
  if (text.endsWith("?")) {
    return false;
  }
  const waits = RELEASE_WAIT_PATTERN.test(text) || RELEASE_WAIT_PATTERN_PL.test(text);
  return (RELEASE_LEAD_PATTERN.test(text) && waits) || RELEASE_ORDER_PATTERN.test(text) || RELEASE_ORDER_PATTERN_PL.test(text);
}

const pendingSchema = z.object({ release_pending: z.object({ items: z.array(z.string()), since: z.string().nullable(), sources: z.array(z.string()) }) });
const rowsSchema = z.object({
  updated_at: z.string(),
  active_roadmap: z.object({ path: z.string(), items: z.array(z.unknown()).default([]) }).nullable(),
});
const rowSchema = z.object({ id: z.string(), status: z.string(), since: z.string().nullish(), detail: z.string().nullish() });

export interface AwaitingRelease {
  /** The merged items no deployed release carries yet. */
  readonly items: readonly string[];
  /** The day the first of them started to wait; null when the state does not say. */
  readonly since: string | null;
}

/** Whether a release deployed at `deployedAt` carries everything the state shows as merged: it was written before it. */
export function isStateReleased(state: unknown, deployedAt: string | null): boolean {
  const parsed = z.object({ updated_at: z.string() }).safeParse(state);
  return parsed.success && deployedAt !== null && Date.parse(deployedAt) > Date.parse(parsed.data.updated_at);
}

/** The merged items the state shows as waiting for a release, optionally of one roadmap file; null when none does. */
export function getAwaitingRelease(state: unknown, path?: string): AwaitingRelease | null {
  const items = new Set<string>();
  const days: string[] = [];
  const add = (ids: readonly string[], since: string | null | undefined): void => {
    ids.forEach((id) => items.add(id));
    if (ids.length > 0 && since !== null && since !== undefined && /^\d{4}-\d{2}-\d{2}/.test(since)) {
      days.push(since.slice(0, 10));
    }
  };
  for (const entry of getStoredEntries(state)) {
    if (isReleaseStatus(entry) && (path === undefined || entry.source.split("#")[0] === path)) {
      add(findItemIds(entry.text), entry.since);
    }
  }
  const pending = pendingSchema.safeParse(state);
  // One list for every roadmap: `sources` names their files.
  if (pending.success && (path === undefined || pending.data.release_pending.sources.some((source) => source.split("#")[0] === path))) {
    add(pending.data.release_pending.items, pending.data.release_pending.since);
  }
  const parsed = rowsSchema.safeParse(state);
  const roadmap = parsed.success ? parsed.data.active_roadmap : null;
  if (roadmap !== null && (path === undefined || roadmap.path === path)) {
    for (const value of roadmap.items) {
      const row = rowSchema.safeParse(value);
      if (row.success && row.data.status === "done_code" && /release/i.test(row.data.detail ?? "")) {
        add([row.data.id], row.data.since);
      }
    }
  }
  return items.size === 0 ? null : { items: [...items], since: days.sort()[0] ?? null };
}

const releaseSchema = z.object({ version: z.string(), publishedAt: z.string() });

/**
 * When the newest release that runs in production was published; null when none is known to. A project with a deploy
 * workflow must run that release in production; without one (a package, a hosting platform) publishing it is enough.
 */
export function getDeployedAt(release: unknown, adapterReads: readonly StoredAdapterRead[], key: string): string | null {
  const parsed = releaseSchema.safeParse(release);
  if (!parsed.success) {
    return null;
  }
  const deploy = getDeployView(adapterReads, key);
  if (deploy.kind === "unknown") {
    return null;
  }
  const isWorkflowDeploy = deploy.kind === "state" && deploy.state.platform === undefined;
  return isWorkflowDeploy && deploy.state.production?.version !== parsed.data.version ? null : parsed.data.publishedAt;
}

/** `getDeployedAt` of every project with stored forge facts, by project key. */
export function getDeployedAtByKey(facts: readonly StoredForgeFacts[], adapterReads: readonly StoredAdapterRead[]): Map<string, string | null> {
  return new Map(facts.map((fact) => [fact.key, getDeployedAt(fact.release, adapterReads, fact.key)]));
}
