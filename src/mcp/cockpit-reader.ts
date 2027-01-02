// Where the MCP tools read from: the same inbox, overview, broadcasts and board the screens build, so both answer the same values.
import type { BroadcastView } from "../broadcast/build-broadcast-view.ts";
import type { CiUsage } from "../ci-usage/build-ci-usage.ts";
import type { Inbox } from "../inbox/build-inbox.ts";
import type { Overview } from "../overview/build-overview.ts";
import type { PlanBoard, PlanGroupFilter } from "../plan/build-plan-board.ts";
import type { LoadedRoadmapView } from "../roadmap/load-roadmap-view.ts";
import type { ProjectState } from "../state/state-schema.ts";
import type { PlanGroupOption } from "./plan-reads.ts";

export interface CockpitReader {
  readonly readInbox: () => Promise<Inbox>;
  /** The overview counts unanswered entries from the inbox, as the screen does. */
  readonly readOverview: (inbox: Inbox) => Promise<Overview>;
  /** The month's CI cost from the stored minutes (FR-18), as the Projects screen shows it. */
  readonly readCiUsage: () => Promise<CiUsage>;
  /** Every broadcast, newest first, as the broadcast list builds it. */
  readonly readBroadcasts: () => Promise<BroadcastView[]>;
  /** One broadcast as its detail page builds it, or null when `id` names none. */
  readonly readBroadcast: (id: string) => Promise<BroadcastView | null>;
  /** Each watched project's stored state from the scan, by key; the database only, never the forge (CT-44). */
  readonly readProjectStates: () => Promise<ReadonlyMap<string, ProjectState | null>>;
  /** One roadmap through the roadmap page's own loader; null when the project's state names no such roadmap. */
  readonly readRoadmap: (projectKey: string, slug: string) => Promise<LoadedRoadmapView | null>;
  /** The Board through its page's loader (PL-4): the stored reads and the owner's picks, never the forge. */
  readonly readPlanBoard: (filter: PlanGroupFilter) => Promise<PlanBoard>;
  /** The owner's project groups, as the board's group picker lists them. */
  readonly readProjectGroups: () => Promise<readonly PlanGroupOption[]>;
}
