// The grouped tabs' strips (BD-4): the group strip (folder icon, project count, status mark), and under it the chosen
// group's project strip at the theme's sub level (the name without `owner/`, status mark). Each mark's label is read
// as part of its tab's name.
import { Folder } from "lucide-react";
import { PageTabs } from "./page-tabs.tsx";
import { TAB_STATUS_TONES, type GroupTab, type ProjectTab, type TabStatus } from "./grouped-tabs.ts";

export interface GroupedTabsCopy {
  /** The group strip's name. */
  readonly groupsLabel: string;
  /** The project strip's name. */
  readonly projectsLabel: string;
  readonly noGroup: string;
  /** What each status mark says to assistive technology. */
  readonly statuses: Readonly<Record<TabStatus, string>>;
}

export interface GroupedTabStripsProps {
  readonly groups: readonly GroupTab[];
  readonly currentGroup: string | null;
  readonly projects: readonly ProjectTab[];
  /** The chosen project's full name; null when none is chosen. */
  readonly currentProject: string | null;
  readonly copy: GroupedTabsCopy;
}

function toStatus(status: TabStatus, copy: GroupedTabsCopy) {
  return { tone: TAB_STATUS_TONES[status], label: copy.statuses[status] };
}

export function GroupedTabStrips({ groups, currentGroup, projects, currentProject, copy }: GroupedTabStripsProps) {
  return (
    <div className="grid min-w-0 gap-1" data-grouped-tabs="">
      <PageTabs
        label={copy.groupsLabel}
        current={currentGroup}
        tabs={groups.map((group) => ({
          key: group.key,
          label: group.name ?? copy.noGroup,
          href: group.href,
          icon: Folder,
          count: group.count,
          status: toStatus(group.status, copy),
        }))}
      />
      {projects.length === 0 ? null : (
        <PageTabs
          label={copy.projectsLabel}
          level="sub"
          current={currentProject}
          tabs={projects.map((project) => ({
            key: project.key,
            label: project.label,
            href: project.href,
            status: toStatus(project.status, copy),
          }))}
        />
      )}
    </div>
  );
}
