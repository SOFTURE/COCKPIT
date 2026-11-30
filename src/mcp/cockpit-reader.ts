// Where the MCP tools read from: the same inbox and overview the screens build, so both answer the same values.
import type { Inbox } from "../inbox/build-inbox.ts";
import type { Overview } from "../overview/build-overview.ts";
import type { LoadedRoadmapView } from "../roadmap/load-roadmap-view.ts";
import type { ProjectState } from "../state/state-schema.ts";

export interface CockpitReader {
  readonly readInbox: () => Promise<Inbox>;
  /** The overview counts unanswered entries from the inbox, as the screen does. */
  readonly readOverview: (inbox: Inbox) => Promise<Overview>;
  /** Each watched project's stored state from the scan, by key; the database only, never the forge (CT-44). */
  readonly readProjectStates: () => Promise<ReadonlyMap<string, ProjectState | null>>;
  /** One roadmap through the roadmap page's own loader; null when the project's state names no such roadmap. */
  readonly readRoadmap: (projectKey: string, slug: string) => Promise<LoadedRoadmapView | null>;
}
