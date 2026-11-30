// Where the MCP tools read from: the same inbox, overview and broadcasts the screens build, so both answer the same values.
import type { BroadcastView } from "../broadcast/build-broadcast-view.ts";
import type { Inbox } from "../inbox/build-inbox.ts";
import type { Overview } from "../overview/build-overview.ts";
import type { LoadedRoadmapView } from "../roadmap/load-roadmap-view.ts";
import type { ProjectState } from "../state/state-schema.ts";

export interface CockpitReader {
  readonly readInbox: () => Promise<Inbox>;
  /** The overview counts unanswered entries from the inbox, as the screen does. */
  readonly readOverview: (inbox: Inbox) => Promise<Overview>;
  /** Every broadcast, newest first, as the broadcast list builds it. */
  readonly readBroadcasts: () => Promise<BroadcastView[]>;
  /** One broadcast as its detail page builds it, or null when `id` names none. */
  readonly readBroadcast: (id: string) => Promise<BroadcastView | null>;
  /** Each watched project's stored state from the scan, by key; the database only, never the forge (CT-44). */
  readonly readProjectStates: () => Promise<ReadonlyMap<string, ProjectState | null>>;
  /** One roadmap through the roadmap page's own loader; null when the project's state names no such roadmap. */
  readonly readRoadmap: (projectKey: string, slug: string) => Promise<LoadedRoadmapView | null>;
}
