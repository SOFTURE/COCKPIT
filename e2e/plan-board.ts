import type { Locator, Page } from "@playwright/test";
import { expect } from "./test.ts";
import { waitForHydration } from "./wait-for-hydration.ts";

// The Board's parts as the theme's `Board` marks them (BD-1): a column by its key (its cards carry the same
// `data-column`, so the slot is part of the selector), its count, a roadmap's section and its fold. Only the board on
// screen: while the page streams, React keeps a copy in a hidden segment (`<div hidden id="S:0">`) until it swaps it
// in, and a locator that matched that copy saw two boards (master CI on 8c8d885).

/** Leaves out anything inside a `[hidden]` subtree, such as React's streamed segment (CSS-hidden columns stay). */
const SHOWN = ":not([hidden] *)";

export type PlanColumnName = "Backlog" | "Next" | "Sent" | "In progress" | "Done";

const COLUMN_KEYS: Readonly<Record<PlanColumnName, string>> = { Backlog: "backlog", Next: "next", Sent: "sent", "In progress": "in_progress", Done: "done" };

export function boardColumn(page: Page, name: PlanColumnName): Locator {
  return boardColumnByKey(page, COLUMN_KEYS[name]);
}

/** A column by its key (`backlog`, `in_progress`, …), as the MCP read names it. */
export function boardColumnByKey(page: Page, key: string): Locator {
  return page.locator(`[data-slot="board-column"][data-column="${key}"]${SHOWN}`);
}

/** The board itself (it carries `data-sorting` while a card is lifted). */
export function boardRoot(page: Page): Locator {
  return page.locator(`[data-slot="board"]${SHOWN}`);
}

export function columnCount(column: Locator): Locator {
  return column.locator('[data-slot="board-column-count"]');
}

export function columnHeading(column: Locator): Locator {
  return column.locator('[data-slot="board-column-header"] > span').first();
}

/** A roadmap's section in a column: its header and, while open, its cards. */
export function roadmapSection(column: Locator, project: string, slug: string): Locator {
  return column.locator('[data-slot="board-section"]', { has: column.page().locator(`[data-roadmap-group="${project}#${slug}"]`) });
}

/** The card IDs of a column or a section, in order; the board re-renders after each move, so the read is polled. */
export async function expectCardIds(scope: Locator, ids: readonly string[]) {
  await expect(scope.locator("[data-card]")).toHaveCount(ids.length);
  await expect(async () => {
    expect(await scope.locator("[data-card]").evaluateAll((elements) => elements.map((element) => element.getAttribute("data-card")))).toEqual(ids);
  }).toPass();
}

/** Opens a folded section; a press before hydration does nothing and a re-render keeps it open, so it is checked. */
export async function openSection(section: Locator) {
  const toggle = section.locator('[data-slot="board-section-toggle"]');
  await waitForHydration(toggle);
  await expect(async () => {
    if ((await toggle.getAttribute("aria-expanded")) !== "true") {
      await toggle.click();
    }
    await expect(section.locator("[data-card]").first()).toBeVisible({ timeout: 1_000 });
  }).toPass();
}
