// How a broadcast was ordered (CT-40), as one quiet badge next to its sender, the same on the broadcast list and on the
// broadcast page. A panel broadcast shows none (most are); an MCP broadcast shows "MCP · <client>", or "MCP" alone
// when COCKPIT cannot name the client.
import { Badge } from "@softure-ai/theme-notion";
import { fillMessage, type AppMessages } from "../../messages/index.ts";
import type { BroadcastOrigin } from "../../modules/projects/broadcasts.ts";

export type OriginCopy = AppMessages["broadcast"]["origin"];

/** The badge's text, or null when the origin shows no badge (the panel). */
export function getOriginLabel(copy: OriginCopy, origin: BroadcastOrigin, client: string | null): string | null {
  if (origin === "panel") {
    return null;
  }
  return client === null ? copy.mcp : fillMessage(copy.mcpClient, { client });
}

export function BroadcastOriginBadge({ copy, origin, client }: {
  readonly copy: OriginCopy;
  readonly origin: BroadcastOrigin;
  readonly client: string | null;
}) {
  const label = getOriginLabel(copy, origin, client);
  if (label === null) {
    return null;
  }
  return (
    <Badge variant="tag" color="gray" title={copy.hint} data-broadcast-origin={origin} className="max-w-full truncate align-middle">
      {label}
    </Badge>
  );
}
