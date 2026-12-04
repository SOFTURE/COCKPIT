// CT-26: every list row in COCKPIT is the theme's `ListEntry` inside the theme's `ListItem`, in the theme's `List` at the
// roomy density. Photographs the list first for the change's evidence (with E2E_EVIDENCE_DIR set, see
// capture-evidence.ts), then checks every item of it. BD-2: it is also the app-wide guard of the trailing icon: a row
// that opens the forge shows the GitHub mark, a row inside COCKPIT the chevron, both in the same 16 px box.
import type { Locator, Page } from "@playwright/test";
import { FAKE_FORGE_ORIGIN } from "./fixtures.ts";
import { expect } from "./test.ts";
import { captureEvidence } from "./capture-evidence.ts";
import { expectOutboundLinks } from "./expect-outbound-links.ts";

/** How far the middles of a row's arrow and its right column may sit apart (half a pixel of rounding either way). */
const MIDDLE_TOLERANCE = 1;
/** The hosts (with their port) of the forge's web pages: GitHub, and the fake forge the e2e servers read. */
const FORGE_HOSTS = ["github.com", new URL(FAKE_FORGE_ORIGIN).host];
/** The theme's trailing icon: 16 px (`size-4`), 8 px from the row's right edge (the row's `px-2`). */
const ARROW_SIZE = 16;
const ARROW_INSET = 8;
const BOX_TOLERANCE = 1;

export async function expectListEntryRows(page: Page, list: Locator, name: string): Promise<void> {
  await captureEvidence(page, { name, target: () => list });
  await expect(list).toHaveAttribute("data-slot", "list");
  await expect(list).toHaveAttribute("data-density", "roomy");
  const items = list.locator(":scope > li");
  await expect(items.first()).toBeVisible();
  // `evaluateAll` reads once and does not wait: the header's refresh can re-render the list between reads, so the
  // checks run until they pass.
  await expect(async () => {
    const shapes = await items.evaluateAll((elements) =>
      elements.map((item) => {
        const [only, ...rest] = Array.from(item.children);
        return item.getAttribute("data-slot") === "list-item" && rest.length === 0 && only?.getAttribute("data-slot") === "list-entry";
      }),
    );
    expect(shapes.length).toBeGreaterThan(0);
    expect(shapes, "every item holds exactly one ListEntry").not.toContain(false);
    await expectArrowLevelWithColumn(items);
    await expectTrailingIconByDestination(items);
  }).toPass();
  // BD-3: the page's text links and link buttons that leave COCKPIT, around the list.
  await expectOutboundLinks(page, 0);
}

/**
 * COCKPIT's row standard (app/row-layout.css): in a row that opens a page and has a state or controls, the arrow and
 * the right column share one middle, so a trash can, a switch or a badge never sits lower than the arrow beside it.
 */
async function expectArrowLevelWithColumn(items: Locator): Promise<void> {
  // eslint-disable-next-line no-restricted-syntax -- runs only inside expectListEntryRows' toPass above
  const offsets = await items.evaluateAll((elements) =>
    elements.flatMap((item) => {
      const arrow = item.querySelector("[data-slot=list-entry-arrow]");
      const column = item.querySelector("[data-slot=list-entry-column]");
      if (arrow === null || column === null || column.querySelector("[data-row-wide]") !== null) {
        return [];
      }
      const arrowBox = arrow.getBoundingClientRect();
      const columnBox = column.getBoundingClientRect();
      return [Math.abs(arrowBox.top + arrowBox.height / 2 - (columnBox.top + columnBox.height / 2))];
    }),
  );
  for (const offset of offsets) {
    expect(offset, "the arrow and the row's state and controls sit on one middle").toBeLessThanOrEqual(MIDDLE_TOLERANCE);
  }
}

/** BD-2's check alone, at the page's current size (e.g. after a spec moved to 390 px): waits until it passes. */
export async function expectTrailingIcons(list: Locator): Promise<void> {
  const items = list.locator(":scope > li");
  await expect(items.first()).toBeVisible();
  await expect(() => expectTrailingIconByDestination(items)).toPass();
}

/**
 * BD-2: the trailing icon says where the row goes. A row whose link opens the forge opens a new tab without a referrer
 * and shows the GitHub mark (no chevron); a row inside COCKPIT shows the chevron (no mark, same tab). Both icons sit in
 * the same box: 16 px, 8 px from the row's right edge. A new forge row that skips `getForgeRowLink` fails here.
 */
async function expectTrailingIconByDestination(items: Locator): Promise<void> {
  // eslint-disable-next-line no-restricted-syntax -- runs only inside a toPass (expectListEntryRows, expectTrailingIcons)
  const rows = await items.evaluateAll(
    (elements, forgeHosts) =>
      elements.flatMap((item) => {
        const link = item.querySelector("a[data-slot=list-entry-title]");
        const arrow = item.querySelector("[data-slot=list-entry-arrow]");
        const entry = item.querySelector("[data-slot=list-entry]");
        if (link === null || arrow === null || entry === null) {
          return [];
        }
        const url = new URL(link.getAttribute("href") ?? "", window.location.href);
        const icon = arrow.querySelector("svg");
        const iconBox = icon?.getBoundingClientRect();
        return [
          {
            href: url.href,
            isForge: forgeHosts.includes(url.host),
            isInApp: url.origin === window.location.origin,
            target: link.getAttribute("target"),
            rel: link.getAttribute("rel"),
            hasMark: arrow.querySelector("[data-slot=github-icon]") !== null,
            hasChevron: arrow.querySelector(".lucide-chevron-right") !== null,
            iconWidth: iconBox?.width ?? 0,
            iconHeight: iconBox?.height ?? 0,
            inset: entry.getBoundingClientRect().right - (iconBox?.right ?? 0),
          },
        ];
      }),
    FORGE_HOSTS,
  );
  for (const row of rows) {
    if (row.isForge) {
      expect(row, `${row.href} opens the forge: GitHub mark, no chevron, a new tab without a referrer`).toMatchObject({
        hasMark: true,
        hasChevron: false,
        target: "_blank",
        rel: "noreferrer",
      });
    } else if (row.isInApp) {
      expect(row, `${row.href} stays in COCKPIT: the chevron, no GitHub mark, the same tab`).toMatchObject({ hasMark: false, hasChevron: true, target: null });
    }
    expect(Math.abs(row.iconWidth - ARROW_SIZE), `${row.href}: the trailing icon is 16 px wide`).toBeLessThanOrEqual(BOX_TOLERANCE);
    expect(Math.abs(row.iconHeight - ARROW_SIZE), `${row.href}: the trailing icon is 16 px high`).toBeLessThanOrEqual(BOX_TOLERANCE);
    expect(Math.abs(row.inset - ARROW_INSET), `${row.href}: the trailing icon sits 8 px from the row's right edge`).toBeLessThanOrEqual(BOX_TOLERANCE);
  }
}
