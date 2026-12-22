import { describe, expect, it } from "vitest";
import { getArchivedItems } from "../../src/adapters/deploy/archived-items.ts";

const path = (change: string) => `context/archive/2026-11-24-${change}/change.md`;
const added = (change: string, item: string) => ({ filename: path(change), status: "added", patch: `@@ -0,0 +1,5 @@\n+---\n+change_id: ${change}\n+status: archived\n+roadmap_item: ${item}\n+---` });

describe("the roadmap items archived since a release", () => {
  it("counts changes added to the archive or moved there", () => {
    const moved = {
      filename: path("search"),
      status: "renamed",
      previous_filename: "context/changes/search/change.md",
      patch: "@@ -1,5 +1,5 @@\n ---\n-status: implementing\n+status: archived\n roadmap_item: OM-4\n ---",
    };
    expect(getArchivedItems([added("export", "OM-5"), moved])).toEqual({ count: 2, hasUnreadable: false });
  });

  it("counts an item once and a change without one not at all", () => {
    const files = [added("a", "OM-5"), added("b", '"OM-5"'), added("c", "null"), added("d", ""), added("e", "~"), added("f", "OM-6 # the second part")];
    expect(getArchivedItems(files)).toEqual({ count: 2, hasUnreadable: false });
  });

  it("ignores later edits of the archive, moves inside it and other files", () => {
    const { patch } = added("a", "OM-5");
    const files = [
      { filename: path("old"), status: "modified", patch },
      { filename: path("old"), status: "removed", patch },
      { filename: path("renamed"), status: "renamed", previous_filename: path("old"), patch },
      { filename: "context/archive/2026-11-24-a/plan.md", status: "added", patch },
      { filename: "context/changes/a/change.md", status: "added", patch },
    ];
    expect(getArchivedItems(files)).toEqual({ count: 0, hasUnreadable: false });
  });

  it("says when the forge did not show an archived change's item", () => {
    expect(getArchivedItems([added("a", "OM-5"), { filename: path("large"), status: "added" }])).toEqual({ count: 1, hasUnreadable: true });
  });
});
