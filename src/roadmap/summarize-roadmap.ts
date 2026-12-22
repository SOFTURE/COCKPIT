// A short card per roadmap of a watched project, from the scan's stored state only (no forge read): enough for the
// owner, or an assistant, to choose where to spend the next run. `done` and `total` are the state's own numbers, the
// same the overview row shows, so the card and the row never disagree.
import type { OwnerQueueEntry, ProjectState } from "../state/state-schema.ts";
import { getActionableEntries } from "../state/owner-entries.ts";
import { ACTIVE_ROADMAP_SLUG, groupStatus } from "./build-roadmap-view.ts";
import { isOpenItemStatus } from "./promote-roadmap.ts";

/** The most open items a card names. */
export const NEXT_ITEMS_LIMIT = 5;

export interface RoadmapNextItem {
  readonly id: string;
  readonly outcome: string | null;
  readonly status: string;
  /** The item's stage while in progress; null for a queued roadmap, whose state carries none. */
  readonly stage: string | null;
}

export interface RoadmapSummary {
  readonly slug: string;
  readonly kind: "active" | "queued";
  readonly title: string | null;
  readonly status: string | null;
  readonly startCondition: string | null;
  readonly path: string;
  readonly done: number;
  readonly total: number;
  readonly openItems: number;
  readonly inProgress: number;
  readonly blocked: number;
  /** The owner's queue entries raised by this roadmap's file. */
  readonly waitingForOwner: number;
  readonly nextItems: readonly RoadmapNextItem[];
}

export interface SummarizeOptions {
  /** Keep queued roadmaps whose every item is done; left out by default. */
  readonly includeDone: boolean;
  /** When the release in production was published; null or left out when not known. */
  readonly deployedAt?: string | null;
}

interface SummaryItem {
  readonly id: string;
  readonly outcome: string | null;
  readonly status: string;
  readonly stage: string | null;
}

interface SummaryInput {
  readonly slug: string;
  readonly kind: "active" | "queued";
  readonly title: string | null;
  readonly status: string | null;
  readonly startCondition: string | null;
  readonly path: string;
  readonly done: number;
  readonly total: number;
  readonly items: readonly SummaryItem[];
}

/** The state counts a dropped item in `total` and never in `done`: it is no open work. */
export function countDropped(items: readonly { readonly status: string }[]): number {
  return items.filter((item) => item.status === "dropped").length;
}

function countWaiting(queue: readonly OwnerQueueEntry[], path: string): number {
  return queue.filter((entry) => entry.source.split("#")[0] === path).length;
}

function summarize(input: SummaryInput, queue: readonly OwnerQueueEntry[]): RoadmapSummary {
  const { items, ...rest } = input;
  return {
    ...rest,
    openItems: Math.max(input.total - input.done - countDropped(items), 0),
    inProgress: items.filter((item) => groupStatus(item.status) === "active").length,
    blocked: items.filter((item) => groupStatus(item.status) === "blocked").length,
    waitingForOwner: countWaiting(queue, input.path),
    nextItems: items.filter((item) => isOpenItemStatus(item.status)).slice(0, NEXT_ITEMS_LIMIT),
  };
}

function isFullyDone(summary: RoadmapSummary): boolean {
  return summary.total > 0 && summary.done > 0 && summary.openItems === 0;
}

/** The active roadmap first, then the queued ones in the state's order; a fully done queued one only on request. */
export function summarizeRoadmaps(state: ProjectState, { includeDone, deployedAt = null }: SummarizeOptions): RoadmapSummary[] {
  const summaries: RoadmapSummary[] = [];
  const queue = getActionableEntries(state, deployedAt);
  const active = state.active_roadmap;
  if (active !== null) {
    summaries.push(
      summarize(
        {
          slug: active.slug ?? ACTIVE_ROADMAP_SLUG,
          kind: "active",
          title: active.title,
          status: active.status,
          startCondition: null,
          path: active.path,
          done: active.done,
          total: active.total,
          items: active.items.map((item) => ({ id: item.id, outcome: item.outcome, status: item.status, stage: item.stage })),
        },
        queue,
      ),
    );
  }
  for (const queued of state.queued) {
    const summary = summarize(
      {
        slug: queued.slug,
        kind: "queued",
        title: queued.title,
        status: queued.status,
        startCondition: queued.start_condition,
        path: queued.path,
        done: queued.done,
        total: queued.total,
        items: queued.items.map((item) => ({ id: item.id, outcome: item.outcome, status: item.status, stage: null })),
      },
      queue,
    );
    if (includeDone || !isFullyDone(summary)) {
      summaries.push(summary);
    }
  }
  return summaries;
}
