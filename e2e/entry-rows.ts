import type { Locator, Page } from "@playwright/test";

// The rows of an entry wherever it is listed before it leaves the project's queue: waiting for an answer, or answered
// and waiting for the project to settle it. Answering moves a row from the first list to the second.
const INBOX_LISTS = /^(Entries waiting for you, oldest first|Entries you answered that the project still lists)$/;
const PROJECT_LISTS = /^(Entries of this project waiting for you|Entries you answered that the project still lists)$/;

export function inboxEntryRows(page: Page): Locator {
  return page.getByRole("list", { name: INBOX_LISTS }).getByRole("listitem");
}

export function projectEntryRows(page: Page): Locator {
  return page.getByRole("list", { name: PROJECT_LISTS }).getByRole("listitem");
}
