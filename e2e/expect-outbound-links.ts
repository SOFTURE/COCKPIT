// BD-3: the app-wide guard of links that leave COCKPIT. On the page as it stands, every link that opens a new tab
// (outside the BD-2 list rows, which `expectListEntryRows` checks) carries the GitHub mark when it opens the forge and
// the external-link icon otherwise, at the theme's 14 px, without a referrer; a link inside COCKPIT carries neither.
// A hand-written forge link that skips `OutboundLink` fails here.
import type { Page } from "@playwright/test";
import { FAKE_FORGE_PORT } from "./fixtures.ts";
import { expect, shown } from "./test.ts";

/**
 * The hosts (with their port) of the forge's web pages: GitHub, the fake forge's fixture pages, and the fake forge
 * itself (the issues and runs it creates). Grafana and npm live on the fake server's other port (`FAKE_SERVICES_PORT`).
 */
const FORGE_HOSTS = ["github.com", "forge.example.test", `127.0.0.1:${String(FAKE_FORGE_PORT)}`];
/** The theme's text-link icon (`*:size-3.5`) and a link button's icon (the theme's `Button` draws `size-4`). */
const TEXT_LINK_ICON_SIZE = 14;
const BUTTON_ICON_SIZE = 16;
const SIZE_TOLERANCE = 1;

interface OutboundLinkShape {
  readonly href: string;
  readonly isForge: boolean;
  readonly isNewTab: boolean;
  readonly rel: string | null;
  readonly hasMark: boolean;
  readonly hasExternalIcon: boolean;
  readonly isButton: boolean;
  /** The icon's rendered size, or null when the link is not laid out (a closed menu, a phone-only copy). */
  readonly iconSize: { readonly width: number; readonly height: number } | null;
}

/** Checks every link of the page; `minimum` is how many outbound links the page must show (it waits for them). */
export async function expectOutboundLinks(page: Page, minimum = 1): Promise<void> {
  await expect(async () => {
    const links = await readLinkShapes(page);
    const outbound = links.filter((link) => link.isNewTab);
    expect(outbound.length, "the page shows its links that leave COCKPIT").toBeGreaterThanOrEqual(minimum);
    for (const link of links) {
      if (!link.isNewTab) {
        expect(link, `${link.href} stays in COCKPIT: neither the GitHub mark nor the external-link icon`).toMatchObject({ hasMark: false, hasExternalIcon: false });
        continue;
      }
      expect(link.rel, `${link.href} opens without a referrer`).toBe("noreferrer");
      if (link.isForge) {
        expect(link, `${link.href} opens the forge: the GitHub mark, no external-link icon`).toMatchObject({ hasMark: true, hasExternalIcon: false });
      } else {
        expect(link, `${link.href} opens another site: the external-link icon, no GitHub mark`).toMatchObject({ hasMark: false, hasExternalIcon: true });
      }
      const size = link.isButton ? BUTTON_ICON_SIZE : TEXT_LINK_ICON_SIZE;
      if (link.iconSize !== null) {
        expect(Math.abs(link.iconSize.width - size), `${link.href}: the icon is ${String(size)} px wide`).toBeLessThanOrEqual(SIZE_TOLERANCE);
        expect(Math.abs(link.iconSize.height - size), `${link.href}: the icon is ${String(size)} px high`).toBeLessThanOrEqual(SIZE_TOLERANCE);
      }
    }
  }).toPass();
}

/** One read of every shown link outside the list rows; call it inside `toPass` only. */
async function readLinkShapes(page: Page): Promise<OutboundLinkShape[]> {
  return shown(page.locator("a[href]:not([data-slot=list-entry-title])")).evaluateAll(
    (elements, forgeHosts) =>
      elements.flatMap((element) => {
        const url = new URL(element.getAttribute("href") ?? "", window.location.href);
        const isNewTab = element.getAttribute("target") === "_blank";
        // A text link's icon is the theme's icon span; a link button draws it as the anchor's own first icon.
        const icon = element.querySelector("[data-slot=external-text-link-icon] svg, :scope > svg");
        const box = icon?.getBoundingClientRect();
        return [
          {
            href: url.href,
            isForge: forgeHosts.includes(url.host),
            isNewTab,
            rel: element.getAttribute("rel"),
            hasMark: element.querySelector("[data-slot=github-icon]") !== null,
            hasExternalIcon: element.querySelector(".lucide-external-link") !== null,
            isButton: element.getAttribute("data-slot") === "button",
            iconSize: box === undefined || box.width === 0 ? null : { width: box.width, height: box.height },
          },
        ];
      }),
    FORGE_HOSTS,
  );
}
