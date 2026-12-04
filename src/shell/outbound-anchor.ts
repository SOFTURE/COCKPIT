// BD-3: the `target` and `rel` of an anchor that leaves COCKPIT as a link button (an outline `Button asChild` around an
// anchor holding `OutboundLinkMark`): a new tab, no referrer. A plain module, so server components can spread it (a
// value exported from a client module reaches them only as a reference).
import { EXTERNAL_LINK_REL } from "@softure-ai/theme-notion";

export const OUTBOUND_ANCHOR = { target: "_blank", rel: EXTERNAL_LINK_REL } as const;
