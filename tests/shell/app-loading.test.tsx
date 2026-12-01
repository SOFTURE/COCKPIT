// The screens' loading boundary: a click on a screen's link shows the page skeleton at once, with a status label in
// the app's language, while the screen's server render runs. Every screen has one, except those that answer 404.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import AppLoading from "../../src/shell/app-loading.tsx";
import { getMessages } from "../../messages/index.ts";
import config from "../../softure.config.ts";
import { PageSkeleton } from "../../src/shell/page-skeleton.tsx";

describe("the app's loading boundary", () => {
  it("shows the page skeleton as a busy status named in the app's language", () => {
    const html = renderToStaticMarkup(<AppLoading />);
    const label = getMessages(config.locale).shell.pageLoading;
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain(`aria-label="${label}"`);
    expect(html).toContain("data-page-skeleton");
  });

  it("speaks Polish", () => {
    const label = getMessages("pl").shell.pageLoading;
    expect(renderToStaticMarkup(<PageSkeleton label={label} />)).toContain(`>${label}</span>`);
  });
});

const APP_DIR = path.join(import.meta.dirname, "../../app/(app)");

function findPages(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? findPages(full) : entry.name === "page.tsx" ? [full] : [];
  });
}

/** The loading boundaries from the page's own folder up to `app/(app)`. */
function findBoundaries(page: string): string[] {
  const boundaries: string[] = [];
  for (let dir = path.dirname(page); dir.startsWith(APP_DIR); dir = path.dirname(dir)) {
    if (existsSync(path.join(dir, "loading.tsx"))) {
      boundaries.push(path.relative(APP_DIR, dir) || ".");
    }
  }
  return boundaries;
}

describe("the screens' loading boundaries", () => {
  // A page that only redirects renders no screen.
  const pages = findPages(APP_DIR)
    .filter((file) => !/^\s*redirect\(/m.test(readFileSync(file, "utf8")) || /<\w/.test(readFileSync(file, "utf8")))
    .map((file) => ({
    name: path.relative(APP_DIR, file),
    // notFound() itself, or requireRole, which answers 404 to anyone without the role.
    answersNotFound: /notFound\(\)|requireRole\(/.test(readFileSync(file, "utf8")),
    boundaries: findBoundaries(file),
  }));

  it("give every screen that never answers 404 a skeleton at once", () => {
    expect(pages.filter((page) => !page.answersNotFound && page.boundaries.length === 0).map((page) => page.name)).toEqual([]);
  });

  it("stay off every screen that answers 404, which a boundary would turn into a 200", () => {
    expect(pages.filter((page) => page.answersNotFound && page.boundaries.length > 0).map((page) => page.name)).toEqual([]);
  });
});
