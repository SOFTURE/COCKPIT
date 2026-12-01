// A row led by a roadmap item's ID keeps the ID in its own column and starts every line under the title in the
// title's column, so nothing sits under the ID tag (the owner's crooked "Open the change" link, 2026-12-01).
import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ItemIdColumns } from "../../src/shell/item-id-columns.tsx";

const ROOT = path.resolve(import.meta.dirname, "../..");

/** The classes of the first element carrying `attribute` in `markup`. */
function classesOf(markup: string, attribute: string): readonly string[] {
  const match = new RegExp(`<[a-z]+ class="([^"]*)" ${attribute}`).exec(markup);
  if (match === null) {
    throw new Error(`No element with ${attribute} in ${markup}`);
  }
  return (match[1] ?? "").split(" ");
}

describe("ItemIdColumns", () => {
  it("puts the ID, the title and the lines under it in the grid's two columns, in that order", () => {
    const markup = renderToStaticMarkup(
      <ItemIdColumns id="RMA-9" title="A new animation">
        <span>Open the change</span>
      </ItemIdColumns>,
    );
    expect(markup).toMatch(/data-id-columns-id[^>]*>.*RMA-9.*data-id-columns-title[^>]*>A new animation<\/span><span[^>]*data-id-columns-body[^>]*><span>Open the change<\/span><\/span><\/span>$/);
    expect(classesOf(markup, "data-id-columns-body")).toContain("col-start-2");
    expect(classesOf(markup, "data-id-columns-title")).toContain("col-start-2");
  });

  it("renders no body when there is nothing under the title", () => {
    expect(renderToStaticMarkup(<ItemIdColumns id="RMA-1" title="Done item" />)).not.toContain("data-id-columns-body");
    const allAbsent = renderToStaticMarkup(
      <ItemIdColumns id="RMA-1" title="Done item">
        {null}
        {false}
      </ItemIdColumns>,
    );
    expect(allAbsent).not.toContain("data-id-columns-body");
  });

  it("gives the ID column a minimum width, never a fixed one, so a long ID does not overlap the title", () => {
    const idClasses = classesOf(renderToStaticMarkup(<ItemIdColumns id="CMP-120" title="Long ID" />), "data-id-columns-id");
    expect(idClasses).toContain("min-w-16");
    expect(idClasses).not.toContain("w-16");
  });

  it("is the one layout of every row that shows an item ID", () => {
    for (const file of ["src/project-page/project-page-sections.tsx", "src/roadmap/roadmap-view.tsx"]) {
      const source = readFileSync(path.join(ROOT, file), "utf8");
      expect(source, file).toContain("<ItemIdColumns");
      expect(source, file).not.toContain("<ItemIdBadge");
    }
  });
});
