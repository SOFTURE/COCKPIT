// The one link action of every screen: an outline button, 44 px on a phone and 28 px from md up, inside COCKPIT or
// to the forge in a new tab. No screen keeps its own copy.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ActionLink } from "../../src/shell/action-link.tsx";

const ROOT = path.join(import.meta.dirname, "../..");

function findSources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return findSources(full);
    }
    return /\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

describe("ActionLink", () => {
  it("renders an internal link as an outline button sized for touch on a phone and compact from md up", () => {
    const markup = renderToStaticMarkup(<ActionLink href="/inbox/history">Answered earlier</ActionLink>);
    expect(markup).toMatch(/^<a [^>]*href="\/inbox\/history"/);
    expect(markup).toContain("md:h-7");
    expect(markup).toContain("md:px-2.5");
    expect(markup).not.toContain('target="_blank"');
    expect(markup).toContain(">Answered earlier</a>");
  });

  it("opens an external link in a new tab without the opener", () => {
    const markup = renderToStaticMarkup(
      <ActionLink href="https://forge.example/example-org/demo-app" isExternal>
        Repository
      </ActionLink>,
    );
    expect(markup).toContain('href="https://forge.example/example-org/demo-app"');
    expect(markup).toContain('target="_blank"');
    expect(markup).toContain('rel="noreferrer"');
  });

  it("is the only ActionLink and the only ACTION_SIZE constant in the app", () => {
    const sources = [...findSources(path.join(ROOT, "app")), ...findSources(path.join(ROOT, "src"))].filter(
      (file) => !file.endsWith(path.join("src", "shell", "action-link.tsx")),
    );
    const copies = sources.filter((file) => {
      const source = readFileSync(file, "utf8");
      return /const ACTION_SIZE\b/.test(source) || /function ActionLink\b/.test(source);
    });
    expect(copies.map((file) => path.relative(ROOT, file))).toEqual([]);
  });
});
