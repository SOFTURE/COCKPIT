// The Packages page's projects in group and project tabs (BD-4): one tab per project group (CT-35 order, No group last)
// and inside the chosen group one tab per project, each tab with its status mark, so the tabs alone say whether every
// project is current. The chosen project's card shows unchanged (CT-1); with no project chosen, one summary line.
import { fillMessage, type AppMessages } from "../../../messages/index.ts";
import { AppLink } from "../../shell/app-link.tsx";
import { GroupedTabStrips } from "../../shell/grouped-tab-strips.tsx";
import { buildGroupedTabs, type TabStatus } from "../../shell/grouped-tabs.ts";
import { TabPanel } from "../../shell/page-tabs.tsx";
import { SectionCard } from "../../shell/section-card.tsx";
import { groupProjects, type GroupRef } from "../../projects/group-projects.ts";
import type { PackagesRow } from "./load-packages.ts";
import { countBehind, PackagesDetails } from "./packages-details.tsx";
import { getPackagesTabStatus } from "./packages-tab-status.ts";

type Copy = AppMessages["packages"];

export const PACKAGES_PATH = "/packages";

export interface PackagesTabsProps {
  readonly rows: readonly PackagesRow[];
  readonly groups: readonly GroupRef[];
  readonly collator: Intl.Collator;
  readonly copy: Copy;
  readonly noGroup: string;
  /** The `group` and `project` query parameters as the address carries them. */
  readonly requestedGroup: string | undefined;
  readonly requestedProject: string | undefined;
  /** The forge's web origin, for issue links. */
  readonly webUrl: string;
  readonly formatTime: (date: Date) => string;
}

/** The chosen group's one line: how many projects need an update, or that all are current. */
export function getPackagesSummary(statuses: readonly TabStatus[], copy: Copy): string {
  const attention = statuses.filter((status) => status === "attention").length;
  if (attention > 0) {
    return fillMessage(copy.summaryAttention, { count: attention, total: statuses.length });
  }
  const unknown = statuses.filter((status) => status === "unknown").length;
  return unknown > 0 ? fillMessage(copy.summaryUnknown, { count: unknown }) : copy.summaryOk;
}

function ProjectCard({ row, index, copy, webUrl, formatTime }: { readonly row: PackagesRow; readonly index: number; readonly copy: Copy; readonly webUrl: string; readonly formatTime: (date: Date) => string }) {
  const behind = row.view.kind === "state" ? countBehind(row.view.state) : 0;
  return (
    <SectionCard
      id={`packages-project-${String(index)}`}
      title={row.fullName}
      description={behind === 0 ? undefined : fillMessage(copy.behindCount, { count: behind })}
      action={
        <AppLink href={`/projects/${row.fullName}`} className="text-small underline underline-offset-2">
          {copy.openProject}
        </AppLink>
      }
    >
      <PackagesDetails view={row.view} copy={copy} webUrl={webUrl} fullName={row.fullName} formatTime={formatTime} />
    </SectionCard>
  );
}

export function PackagesTabs({ rows, groups, collator, copy, noGroup, requestedGroup, requestedProject, webUrl, formatTime }: PackagesTabsProps) {
  const tabs = buildGroupedTabs({
    basePath: PACKAGES_PATH,
    sections: groupProjects(rows, groups, { collator }),
    requestedGroup,
    requestedProject,
    getStatus: (row) => getPackagesTabStatus(row.view),
  });
  const shownGroup = tabs.groups.find((group) => group.key === tabs.currentGroup);
  const chosen = tabs.currentProject;
  return (
    <>
      <GroupedTabStrips
        groups={tabs.groups}
        currentGroup={tabs.currentGroup}
        projects={tabs.projects}
        currentProject={chosen?.fullName ?? null}
        copy={{
          groupsLabel: copy.groupsLabel,
          projectsLabel: fillMessage(copy.projectsLabel, { group: shownGroup?.name ?? noGroup }),
          noGroup,
          statuses: copy.tabStatuses,
        }}
      />
      <TabPanel current={chosen?.fullName ?? tabs.currentGroup ?? ""}>
        {chosen === null ? (
          <p className="text-small text-muted-foreground" data-packages-summary="">
            {getPackagesSummary(tabs.projectStatuses, copy)}
          </p>
        ) : (
          // The card's heading id stays its place in watch order.
          <ProjectCard row={chosen} index={rows.indexOf(chosen)} copy={copy} webUrl={webUrl} formatTime={formatTime} />
        )}
      </TabPanel>
    </>
  );
}
