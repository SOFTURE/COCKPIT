"use client";
// BD-3: the one look of a link that leaves COCKPIT. Every text link and link button that opens a new tab goes through
// it: a link to the forge carries the GitHub mark and says "opens GitHub in a new tab", any other site keeps the
// theme's external-link icon. The look is the theme's `ExternalTextLink` (the same as a BD-2 forge row); COCKPIT only
// picks the icon by the link's host and supplies its own copy. The forge origin and the copy come from
// `OutboundLinkProvider` in the app layout, so no caller threads them.
import { describeExternalLink, EXTERNAL_LINK_REL, ExternalTextLink, GitHubIcon } from "@softure-ai/theme-notion";
import { ExternalLink } from "lucide-react";
import { createContext, useContext, type ComponentProps, type ReactNode } from "react";

/** GitHub's web origin: always the forge, whatever FORGE_API_URL names. */
const GITHUB_WEB_URL = "https://github.com";

export interface OutboundLinkSettings {
  /** The forge's web origin (`getForgeWebUrl(FORGE_API_URL)`). */
  readonly forgeWebUrl: string;
  /** The app's "opens GitHub in a new tab" (`forgeLink.hint`); the theme's own copy when missing. */
  readonly forgeHint?: string;
  /** The app's "opens in a new tab" (`forgeLink.newTabHint`), for every other site; the theme's own copy when missing. */
  readonly newTabHint?: string;
}

/** Without a provider (unit tests, pages outside the app layout) only github.com counts as the forge. */
const OutboundLinkContext = createContext<OutboundLinkSettings>({ forgeWebUrl: GITHUB_WEB_URL });

export function OutboundLinkProvider({ children, ...settings }: OutboundLinkSettings & { readonly children: ReactNode }) {
  return <OutboundLinkContext value={settings}>{children}</OutboundLinkContext>;
}

/** Whether `href` opens a page on the forge: github.com, or the configured forge's web origin. */
export function isForgeUrl(href: string, forgeWebUrl: string): boolean {
  if (!URL.canParse(href)) {
    return false;
  }
  const { origin } = new URL(href);
  return origin === GITHUB_WEB_URL || (URL.canParse(forgeWebUrl) && origin === new URL(forgeWebUrl).origin);
}

interface LinkTarget {
  readonly icon: ReactNode;
  readonly hint: string | undefined;
}

function useLinkTarget(href: string): LinkTarget {
  const settings = useContext(OutboundLinkContext);
  return isForgeUrl(href, settings.forgeWebUrl)
    ? { icon: <GitHubIcon data-outbound-mark="forge" />, hint: settings.forgeHint }
    : { icon: <ExternalLink aria-hidden="true" data-outbound-mark="web" />, hint: settings.newTabHint };
}

export type OutboundLinkProps = Omit<ComponentProps<"a">, "target" | "rel" | "href"> & { readonly href: string };

/** A text link that leaves COCKPIT: the theme's external text link, with the GitHub mark when it opens the forge. */
export function OutboundLink({ href, className, children, ...props }: OutboundLinkProps) {
  const target = useLinkTarget(href);
  // The text keeps the colour of the line it sits in (a red CI result, a muted detail line); a caller may set its own.
  const linkClassName = className === undefined ? "text-inherit" : `text-inherit ${className}`;
  return (
    <ExternalTextLink href={href} icon={target.icon} hint={target.hint} className={linkClassName} {...props}>
      {children}
    </ExternalTextLink>
  );
}

/**
 * The icon and the announced hint of a link button that leaves COCKPIT (an outline `Button asChild` around an anchor
 * spread with `OUTBOUND_ANCHOR`): put inside the anchor, before its text, in the button's icon slot.
 */
export function OutboundLinkMark({ href }: { readonly href: string }) {
  const target = useLinkTarget(href);
  return (
    <>
      {target.icon}
      <span className="sr-only">{` (${describeExternalLink({ hint: target.hint })})`}</span>
    </>
  );
}

/** The `target` and `rel` of an anchor around `OutboundLinkMark`: a new tab, no referrer. */
export const OUTBOUND_ANCHOR = { target: "_blank", rel: EXTERNAL_LINK_REL } as const;
