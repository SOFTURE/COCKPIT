// A project's Settings tab (CT-31): the group select's options in the order every grouped surface uses, No group
// last, the project's group selected (No group when it has none or its group is gone), and the link to the groups; and
// the Health card (GH-2): its Source row, the "Read health" switch and the "Grafana folder" field.
import { TooltipProvider } from "@softure-ai/theme-notion";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getMessages } from "../../messages/index.ts";
import type { HealthFolderSetting } from "../../modules/projects/health-folder.ts";
import { buildProjectGroupOptions, NO_GROUP_VALUE, toGroupIdField } from "../../src/project-page/project-group-options.ts";
import { ProjectSettingsSection } from "../../src/project-page/project-settings-section.tsx";
import { createGroupCollator } from "../../src/projects/group-projects.ts";

const COLLATOR = createGroupCollator("pl");
const GROUPS = [
  { id: 3, name: "Zeta" },
  { id: 1, name: "Émile clients" },
  { id: 2, name: "atlas" },
];
const SAVE = () => Promise.resolve({ ok: true, message: "" });

const AUTOMATIC: HealthFolderSetting = { folderUid: null, isOff: false };

function render(groupId: number | null, groups = GROUPS, health: { setting: HealthFolderSetting; source: string } = { setting: AUTOMATIC, source: "Folder alpha-app alerts, found by the repository name" }): string {
  return renderToStaticMarkup(
    <TooltipProvider>
      <ProjectSettingsSection
        repositoryKey="example-org/grouping-app"
        groupId={groupId}
        groups={groups}
        collator={COLLATOR}
        copy={getMessages("en").projectSettings}
        action={SAVE}
        health={{ ...health, action: SAVE }}
      />
    </TooltipProvider>,
  );
}

describe("buildProjectGroupOptions", () => {
  it("lists the groups in the locale's name order and selects the project's group", () => {
    expect(buildProjectGroupOptions(GROUPS, 1, COLLATOR)).toEqual({
      groups: [
        { value: "2", label: "atlas" },
        { value: "1", label: "Émile clients" },
        { value: "3", label: "Zeta" },
      ],
      selected: "1",
    });
  });

  it("selects No group for a project without a group or with a group that is gone", () => {
    expect(buildProjectGroupOptions(GROUPS, null, COLLATOR).selected).toBe(NO_GROUP_VALUE);
    expect(buildProjectGroupOptions(GROUPS, 99, COLLATOR).selected).toBe(NO_GROUP_VALUE);
  });

  it("holds only No group when no group is defined", () => {
    expect(buildProjectGroupOptions([], null, COLLATOR)).toEqual({ groups: [], selected: NO_GROUP_VALUE });
  });

  it("sends an empty group id for No group and the id otherwise", () => {
    expect(toGroupIdField(NO_GROUP_VALUE)).toBe("");
    expect(toGroupIdField("12")).toBe("12");
  });
});

describe("ProjectSettingsSection", () => {
  it("shows one Group card with the select named Group and a link to manage the groups", () => {
    const markup = render(1);
    expect(markup).toContain(">Group</h2>");
    expect(markup.match(/data-project-group-select/g)).toHaveLength(1);
    expect(markup).toContain('aria-label="Group"');
    expect(markup).toMatch(/href="\/settings#project-groups-heading"[^>]*>Manage groups</);
  });

  it("asks to add groups in Settings when none is defined", () => {
    expect(render(null, [])).toMatch(/href="\/settings#project-groups-heading"[^>]*>Add groups in Settings</);
  });

  it("shows a Health card with the source, a switch on, and an empty folder field that reads Automatic", () => {
    const markup = render(1);
    expect(markup).toContain(">Health</h2>");
    expect(markup).toMatch(/data-detail="health-setting-source".*Source.*Folder alpha-app alerts, found by the repository name/s);
    expect(markup).toMatch(/role="switch" aria-checked="true"[^>]*aria-label="Read health"/);
    expect(markup).toMatch(/<input[^>]*placeholder="Automatic"[^>]*aria-label="Grafana folder" name="folderUid" value=""/);
    expect(markup).toContain(">Save</button>");
  });

  it("shows a folder set by hand in the field, its source set by hand, and the switch off when health is off", () => {
    const set = render(1, GROUPS, { setting: { folderUid: "omega-alerts", isOff: false }, source: "Folder omega alerts, set by hand" });
    expect(set).toMatch(/<input[^>]*value="omega-alerts"/);
    expect(set).toContain("Folder omega alerts, set by hand");
    const off = render(1, GROUPS, { setting: { folderUid: "omega-alerts", isOff: true }, source: "Off: this project shows no health." });
    expect(off).toMatch(/aria-checked="false"/);
    expect(off).toContain(">Off</label>");
  });
});
