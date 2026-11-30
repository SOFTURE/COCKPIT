// Where the MCP tools read from: the same inbox, overview and broadcasts the screens build, so both answer the same values.
import type { BroadcastView } from "../broadcast/build-broadcast-view.ts";
import type { Inbox } from "../inbox/build-inbox.ts";
import type { Overview } from "../overview/build-overview.ts";

export interface CockpitReader {
  readonly readInbox: () => Promise<Inbox>;
  /** The overview counts unanswered entries from the inbox, as the screen does. */
  readonly readOverview: (inbox: Inbox) => Promise<Overview>;
  /** Every broadcast, newest first, as the broadcast list builds it. */
  readonly readBroadcasts: () => Promise<BroadcastView[]>;
  /** One broadcast as its detail page builds it, or null when `id` names none. */
  readonly readBroadcast: (id: string) => Promise<BroadcastView | null>;
}
