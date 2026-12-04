// BD-4: the Packages page in group and project tabs: no card until a project is chosen, one summary line instead; the
// chosen project's card unchanged, with its heading id from its place in watch order.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getMessages } from "../../messages/index.ts";
import type { PackagesRow } from "../../src/adapters/packages/load-packages.ts";
import { getPackagesSummary, PackagesTabs } from "../../src/adapters/packages/packages-tabs.tsx";
import { createGroupCollator } from "../../src/projects/group-projects.ts";

const COPY = getMessages("en").packages;
const GROUPS = [
  { id: 2, name: "Pine desk" },
  { id: 1, name: "Oak desk" },
];

function row(fullName: string, groupId: number | null): PackagesRow {
  return { key: fullName, fullName, groupId, view: { kind: "unknown", reason: "manifest_unreadable" } };
}

const ROWS = [row("pine-labs/pine-app", 2), row("oak-works/oak-docs", 1), row("oak-works/oak-app", 1)];

function render(requestedGroup?: string, requestedProject?: string): string {
  return renderToStaticMarkup(
    <PackagesTabs
      rows={ROWS}
      groups={GROUPS}
      collator={createGroupCollator("en")}
      copy={COPY}
      noGroup="No group"
      requestedGroup={requestedGroup}
      requestedProject={requestedProject}
      webUrl="https://forge.example.test"
      formatTime={() => "Nov 26, 2026, 1:00 PM"}
    />,
  );
}

describe("the Packages tabs", () => {
  it("open the first group in name order with one summary line and no card", () => {
    const html = render();
    expect(html).toMatch(/href="\/packages\?group=1"[^>]*aria-current="page"/);
    expect(html).toContain('aria-label="Projects in Oak desk"');
    expect(html).toContain("No project needs an update; 2 without package data.");
    expect(html).not.toContain('data-packages-details');
  });

  it("show the chosen project's card with its link, details and heading id from watch order", () => {
    const html = render("1", "oak-works/oak-app");
    expect(html).toContain('<h2 id="packages-project-2" class="text-heading-3">oak-works/oak-app</h2>');
    expect(html).toContain('href="/projects/oak-works/oak-app"');
    expect(html).toContain('data-packages-details="unknown"');
    expect(html).not.toContain("data-packages-summary");
  });
});

describe("the summary line", () => {
  it("counts the projects that need an update", () => {
    expect(getPackagesSummary(["attention", "ok", "unknown"], COPY)).toBe("1 of 3 projects need an update.");
  });

  it("says all is current when every project is ok", () => {
    expect(getPackagesSummary(["ok", "ok"], COPY)).toBe("All packages current.");
  });

  it("names the projects without data when none needs an update", () => {
    expect(getPackagesSummary(["ok", "unknown"], COPY)).toBe("No project needs an update; 1 without package data.");
  });
});
