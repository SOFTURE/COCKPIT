// BD-4: the grouped tabs: the group and project chosen from the address with their fallbacks, project tabs named
// without the `owner/` prefix, each tab's status label read in its accessible name.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GroupedTabStrips } from "../../src/shell/grouped-tab-strips.tsx";
import { buildGroupedTabs, getProjectTabLabel, NO_GROUP_KEY, type TabStatus } from "../../src/shell/grouped-tabs.ts";
import type { ProjectGroupSection } from "../../src/projects/group-projects.ts";

interface Project {
  readonly fullName: string;
  readonly groupId: number | null;
  readonly status: TabStatus;
}

const SECTIONS: ProjectGroupSection<Project>[] = [
  {
    group: { id: 1, name: "Oak desk" },
    projects: [
      { fullName: "oak-works/oak-app", groupId: 1, status: "attention" },
      { fullName: "oak-works/oak-docs", groupId: 1, status: "ok" },
    ],
  },
  { group: { id: 2, name: "Pine desk" }, projects: [{ fullName: "pine-labs/pine-app", groupId: 2, status: "ok" }] },
  { group: null, projects: [{ fullName: "example-org/stray-app", groupId: null, status: "unknown" }] },
];

function build(requestedGroup?: string, requestedProject?: string) {
  return buildGroupedTabs({ basePath: "/packages", sections: SECTIONS, requestedGroup, requestedProject, getStatus: (project) => project.status });
}

const COPY = {
  groupsLabel: "Project groups",
  projectsLabel: "Projects in Oak desk",
  noGroup: "No group",
  statuses: { ok: "all current", attention: "needs an update", unknown: "no data" },
} as const;

describe("the grouped tabs' model", () => {
  it("lists every group with its count, status and link, No group last", () => {
    expect(build().groups).toEqual([
      { key: "1", name: "Oak desk", href: "/packages?group=1", count: 2, status: "attention" },
      { key: "2", name: "Pine desk", href: "/packages?group=2", count: 1, status: "ok" },
      { key: NO_GROUP_KEY, name: null, href: "/packages?group=none", count: 1, status: "unknown" },
    ]);
  });

  it("opens the first group with no project chosen by default", () => {
    const tabs = build();
    expect(tabs.currentGroup).toBe("1");
    expect(tabs.currentProject).toBeNull();
    expect(tabs.projectStatuses).toEqual(["attention", "ok"]);
  });

  it("names project tabs without the owner prefix and links them with group and project", () => {
    expect(build("1").projects).toEqual([
      { key: "oak-works/oak-app", label: "oak-app", href: "/packages?group=1&project=oak-works%2Foak-app", status: "attention" },
      { key: "oak-works/oak-docs", label: "oak-docs", href: "/packages?group=1&project=oak-works%2Foak-docs", status: "ok" },
    ]);
    expect(getProjectTabLabel("jarmatys/ASYSTENT")).toBe("ASYSTENT");
    expect(getProjectTabLabel("no-owner")).toBe("no-owner");
  });

  it("chooses the requested group and project", () => {
    const tabs = build("2", "pine-labs/pine-app");
    expect(tabs.currentGroup).toBe("2");
    expect(tabs.currentProject?.fullName).toBe("pine-labs/pine-app");
  });

  it("opens the group that holds a project requested without a group", () => {
    const tabs = build(undefined, "example-org/stray-app");
    expect(tabs.currentGroup).toBe(NO_GROUP_KEY);
    expect(tabs.currentProject?.fullName).toBe("example-org/stray-app");
  });

  it("falls back to the group with no project chosen when the group does not hold the project", () => {
    const tabs = build("2", "oak-works/oak-app");
    expect(tabs.currentGroup).toBe("2");
    expect(tabs.currentProject).toBeNull();
  });

  it("falls back to the first group for an unknown group", () => {
    expect(build("99").currentGroup).toBe("1");
  });

  it("has no current group and no projects when there are no groups", () => {
    const tabs = buildGroupedTabs<Project>({ basePath: "/packages", sections: [], requestedGroup: undefined, requestedProject: undefined, getStatus: (project) => project.status });
    expect(tabs).toEqual({ groups: [], currentGroup: null, projects: [], currentProject: null, projectStatuses: [] });
  });
});

describe("the grouped tab strips", () => {
  function render(currentProject: string | null): string {
    const tabs = build("1", currentProject ?? undefined);
    return renderToStaticMarkup(<GroupedTabStrips groups={tabs.groups} currentGroup={tabs.currentGroup} projects={tabs.projects} currentProject={currentProject} copy={COPY} />);
  }

  it("draws the group strip at the top level and the project strip at the sub level", () => {
    const html = render(null);
    expect(html).toContain('aria-label="Project groups"');
    expect(html).toMatch(/<nav aria-label="Projects in Oak desk" data-slot="tab-bar" data-level="sub"/);
  });

  it("puts each tab's status label into its accessible name, with the tone's mark", () => {
    const html = render(null);
    const oakTab = /<a href="\/packages\?group=1"[^>]*>(.*?)<\/a>/.exec(html)?.[1] ?? "";
    expect(oakTab).toContain("Oak desk");
    expect(oakTab).toContain('data-tone="warning"');
    expect(oakTab).toContain('<span data-slot="tab-bar-status-label" class="sr-only">, needs an update</span>');
    const noGroupTab = /<a href="\/packages\?group=none"[^>]*>(.*?)<\/a>/.exec(html)?.[1] ?? "";
    expect(noGroupTab).toContain("No group");
    expect(noGroupTab).toContain('data-tone="neutral"');
    const docsTab = /<a href="\/packages\?group=1&amp;project=oak-works%2Foak-docs"[^>]*>(.*?)<\/a>/.exec(html)?.[1] ?? "";
    expect(docsTab).toContain("oak-docs");
    expect(docsTab).not.toContain("oak-works/");
    expect(docsTab).toContain('data-tone="success"');
    expect(docsTab).toContain(", all current");
  });

  it("marks the chosen group, and no project until one is chosen", () => {
    const none = render(null);
    expect(none.match(/aria-current="page"/g)).toHaveLength(1);
    expect(none).toMatch(/href="\/packages\?group=1"[^>]*aria-current="page"/);
    const chosen = render("oak-works/oak-docs");
    expect(chosen.match(/aria-current="page"/g)).toHaveLength(2);
    expect(chosen).toMatch(/project=oak-works%2Foak-docs"[^>]*aria-current="page"/);
  });
});
