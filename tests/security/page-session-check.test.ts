import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const APP_DIR = join(import.meta.dirname, "../../app/(app)");

/** Pages that render nothing of their own: the landing page only redirects. */
const PAGES_WITHOUT_DATA = new Set(["page.tsx"]);

function findPages(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      return findPages(path);
    }
    return entry.name === "page.tsx" ? [path] : [];
  });
}

describe("pages under app/(app)", () => {
  // The (app) layout's check does not protect a page: Next renders only the segments the client's router state
  // asks for, so a crafted RSC request can render a page without its layout.
  it("check the session themselves before reading anything", () => {
    const pages = findPages(APP_DIR).map((path) => relative(APP_DIR, path));
    const unchecked = pages.filter((page) => {
      if (PAGES_WITHOUT_DATA.has(page)) {
        return false;
      }
      const source = readFileSync(join(APP_DIR, page), "utf8");
      return !/await require(User|Role)\(/.test(source);
    });

    expect(pages.length).toBeGreaterThan(10);
    expect(unchecked).toEqual([]);
  });
});
