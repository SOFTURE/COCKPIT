// How a broadcast was ordered (CT-40): one quiet badge next to the sender, none for the panel.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getMessages } from "../../messages/index.ts";
import { BroadcastOriginBadge, getOriginLabel } from "../../src/broadcast/broadcast-origin-badge.tsx";

const EN = getMessages("en").broadcast.origin;
const PL = getMessages("pl").broadcast.origin;

describe("broadcast origin badge", () => {
  it("names an MCP broadcast with its client", () => {
    expect(getOriginLabel(EN, "mcp", "Example Assistant")).toBe("MCP · Example Assistant");
    expect(getOriginLabel(PL, "mcp", "Example Assistant")).toBe("MCP · Example Assistant");
  });

  it("names an MCP broadcast of an unknown client as MCP alone", () => {
    expect(getOriginLabel(EN, "mcp", null)).toBe("MCP");
  });

  it("shows no badge for a panel broadcast", () => {
    expect(getOriginLabel(EN, "panel", null)).toBeNull();
    expect(renderToStaticMarkup(<BroadcastOriginBadge copy={EN} origin="panel" client={null} />)).toBe("");
  });

  it("renders the MCP badge as a theme tag with its hint", () => {
    const markup = renderToStaticMarkup(<BroadcastOriginBadge copy={EN} origin="mcp" client="Example Assistant" />);

    expect(markup).toContain('data-broadcast-origin="mcp"');
    expect(markup).toContain('title="Ordered by an assistant over MCP"');
    expect(markup).toContain("MCP · Example Assistant</");
  });
});
