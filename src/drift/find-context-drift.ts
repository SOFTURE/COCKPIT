// Context drift against the forge (CT-3): a project whose forge published a release after work its
// `context/state.json` still shows as waiting for one (nobody ran `wt-roadmap.py released <tag>`), or whose active
// roadmap has every row done and is still live instead of closed. Read from what the scan already stored: the state
// and the forge's latest release, both narrowed here because stored JSON is read defensively.
// The state lists no done rows (`@softure-ai/skills` context_state.py): `active_roadmap.items` holds the open ones,
// `done` / `total` count them all, and the rows waiting for a release are one `word` entry of the owner queue.
import { z } from "zod";

export type ContextDrift =
  | {
      readonly kind: "release_not_settled";
      readonly version: string;
      /** `YYYY-MM-DD` the release was published. */
      readonly date: string;
      /** The roadmap rows still waiting for a release, at least one of them merged before that one. */
      readonly items: readonly string[];
    }
  | { readonly kind: "finished_roadmap_live"; readonly slug: string | null; readonly total: number };

export interface FindContextDriftInput {
  /** The stored `context/state.json`; anything that is not one finds no drift. */
  readonly state: unknown;
  /** The stored latest release (`{ version, date }`) or null when the forge has none. */
  readonly release: unknown;
}

const driftStateSchema = z.object({
  active_roadmap: z
    .object({
      slug: z.string().nullable(),
      path: z.string(),
      done: z.number(),
      total: z.number(),
      items: z.array(z.object({ status: z.string() })),
    })
    .nullable(),
  owner_queue: z.array(z.object({ kind: z.string(), source: z.string(), since: z.string().nullable(), text: z.string() })),
});
type DriftState = z.infer<typeof driftStateSchema>;

const releaseSchema = z.object({ version: z.string(), date: z.string().nullable() });

/** The release word's text (context_state.py): `release: AL-1, AL-2 merged and waiting for a release`. */
const RELEASE_WORD_PATTERN = /^release: (.+) merged and waiting for a release$/;

/** The rows the active roadmap waits to release, and the day the earliest of them merged. */
function findReleaseWord(state: DriftState): { readonly items: readonly string[]; readonly since: string } | null {
  for (const entry of state.owner_queue) {
    const items = entry.kind === "word" && entry.source === `${state.active_roadmap?.path ?? ""}#At a glance` ? RELEASE_WORD_PATTERN.exec(entry.text)?.[1] : undefined;
    if (items !== undefined && entry.since !== null) {
      return { items: items.split(",").map((item) => item.trim()), since: entry.since };
    }
  }
  return null;
}

function findUnsettledRelease(state: DriftState, release: z.infer<typeof releaseSchema> | null): ContextDrift | null {
  const word = findReleaseWord(state);
  if (word === null || release === null || release.date === null) {
    return null;
  }
  // Both dates are day-precise: a release on the merge day may predate the merge, so only a later day counts.
  const isLater = release.date.slice(0, 10) > word.since.slice(0, 10);
  return isLater ? { kind: "release_not_settled", version: release.version, date: release.date, items: word.items } : null;
}

/** Finished: every row is done or dropped, at least one is done, and nothing of the roadmap waits for the owner. */
function findFinishedRoadmap(state: DriftState): ContextDrift | null {
  const roadmap = state.active_roadmap;
  if (roadmap === null || roadmap.done === 0 || state.owner_queue.some((entry) => entry.source.startsWith(`${roadmap.path}#`))) {
    return null;
  }
  const isFinished = roadmap.items.every((item) => item.status === "dropped") && roadmap.done + roadmap.items.length >= roadmap.total;
  return isFinished ? { kind: "finished_roadmap_live", slug: roadmap.slug, total: roadmap.total } : null;
}

/** Every drift of one project's context against its forge, release first; empty when the context is settled. */
export function findContextDrift({ state, release }: FindContextDriftInput): ContextDrift[] {
  const parsedState = driftStateSchema.safeParse(state);
  if (!parsedState.success) {
    return [];
  }
  const parsedRelease = releaseSchema.safeParse(release);
  return [findUnsettledRelease(parsedState.data, parsedRelease.success ? parsedRelease.data : null), findFinishedRoadmap(parsedState.data)].filter(
    (drift): drift is ContextDrift => drift !== null,
  );
}
