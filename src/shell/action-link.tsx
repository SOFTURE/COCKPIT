// The one header and section action that is a link (an outline button): inside COCKPIT, or to the forge in a new tab
// with the GitHub mark before its text (BD-3, `OutboundLinkMark`).
// 44 px on a phone, the theme's 28 px control from md up. Every screen's link action renders through it.
import { Button } from "@softure-ai/theme-notion";
import type { ReactNode } from "react";
import { AppLink } from "./app-link.tsx";
import { OUTBOUND_ANCHOR } from "./outbound-anchor.ts";
import { OutboundLinkMark } from "./outbound-link.tsx";

/** 44 px on a phone, the theme's 28 px control from md up. */
export const ACTION_SIZE = "md:h-7 md:px-2.5";

export interface ActionLinkProps {
  readonly href: string;
  readonly children: ReactNode;
  readonly isExternal?: boolean;
}

export function ActionLink({ href, children, isExternal = false }: ActionLinkProps) {
  return (
    <Button asChild variant="outline" size="touch" className={ACTION_SIZE}>
      {isExternal ? (
        <a href={href} {...OUTBOUND_ANCHOR}>
          <OutboundLinkMark href={href} />
          {children}
        </a>
      ) : (
        <AppLink href={href}>{children}</AppLink>
      )}
    </Button>
  );
}
