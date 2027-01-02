// The overview (FR-7, FR-8): every watched project with its status and the numbers behind it, in the owner's project
// groups (CT-32); inside a group broken first, idle last, then by name. The "To release" tab (RF-3, `?view=release`)
// keeps the projects whose release is worth ordering, longest-waiting first. Above the projects: what CI cost this month in
// all of them against the budget (FR-18), and the notice of a budget threshold just passed.
import { requireUser } from "@softure-ai/auth/next";
import { FolderKanban, Rocket } from "lucide-react";
import { fillMessage, getMessages } from "../../../../messages/index.ts";
import config from "../../../../softure.config.ts";
import { PageLayout } from "../../../../src/shell/page-layout.tsx";
import { CiBudgetNotice } from "../../../../src/ci-usage/ci-budget-notice.tsx";
import { CiUsageSection } from "../../../../src/ci-usage/ci-usage-section.tsx";
import { loadCiUsage, loadThresholdNotice } from "../../../../src/ci-usage/load-ci-usage.ts";
import { loadInbox } from "../../../../src/inbox/load-inbox.ts";
import { loadOverview } from "../../../../src/overview/load-overview.ts";
import { OverviewRow } from "../../../../src/overview/overview-row.tsx";
import { buildOverviewTabs } from "../../../../src/overview/overview-tabs.ts";
import { createTimeFormatter } from "../../../../src/projects/format-time.ts";
import { createGroupCollator, groupProjects } from "../../../../src/projects/group-projects.ts";
import { loadProjectGroups } from "../../../../src/projects/load-project-groups.ts";
import { ProjectGroupSections } from "../../../../src/projects/project-group-sections.tsx";
import { loadScanStatus } from "../../../../src/scan/scan-status.ts";
import { EmptyState } from "../../../../src/shell/empty-page.tsx";
import { PageTabs, TabPanel } from "../../../../src/shell/page-tabs.tsx";
import { confirmCiBudgetAction } from "../../ci-usage/actions.ts";

const TAB_ICONS = { all: FolderKanban, release: Rocket } as const;

export default async function ProjectsPage({ searchParams }: {
  readonly searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}) {
  await requireUser();
  const { view } = await searchParams;
  const messages = getMessages(config.locale);
  const copy = messages.overview;
  const [inbox, scan, groups, ciUsage, notice] = await Promise.all([loadInbox(), loadScanStatus(), loadProjectGroups(), loadCiUsage(), loadThresholdNotice()]);
  const overview = await loadOverview(inbox);
  const formatTime = createTimeFormatter(config.locale, config.timezone);
  const lastScan = scan.lastSucceededAt === null ? copy.neverScanned : fillMessage(copy.lastScan, { time: formatTime(scan.lastSucceededAt) });
  const tabs = buildOverviewTabs(overview.rows, typeof view === "string" ? view : undefined);
  const sections = groupProjects(tabs.rows, groups, { collator: createGroupCollator(config.locale) });
  return (
    <PageLayout title={copy.title} description={copy.description}>
      {overview.rows.length === 0 ? (
        <EmptyState icon={FolderKanban} title={copy.emptyTitle} description={copy.emptyDescription} />
      ) : (
        <>
          {notice === null ? null : <CiBudgetNotice notice={notice} copy={messages.ciUsage} locale={config.locale} action={confirmCiBudgetAction} />}
          <PageTabs
            label={copy.tabsLabel}
            current={tabs.current}
            tabs={tabs.tabs.map((tab) => ({ ...tab, label: copy.tabs[tab.key], icon: TAB_ICONS[tab.key] }))}
          />
          <TabPanel current={tabs.current}>
            <p className="text-small text-muted-foreground">{lastScan}</p>
            {tabs.current === "all" ? <CiUsageSection usage={ciUsage} copy={messages.ciUsage} locale={config.locale} formatTime={formatTime} /> : null}
            {sections.length === 0 ? (
              <EmptyState icon={Rocket} title={copy.nothingToReleaseTitle} description={copy.nothingToRelease} />
            ) : (
              <ProjectGroupSections
                sections={sections}
                copy={messages.projectGroupSections}
                listLabel={messages.projectGroupSections.projectsListLabel}
                getKey={(row) => row.key}
                renderRow={(row) => (
                  <OverviewRow
                    row={row}
                    copy={copy}
                    healthCopy={messages.health}
                    wakeCopy={messages.wake}
                    driftCopy={messages.drift}
                    compactCopy={messages.compactBadges}
                    deployCopy={messages.deploy}
                    locale={config.locale}
                    formatTime={formatTime}
                  />
                )}
              />
            )}
          </TabPanel>
        </>
      )}
    </PageLayout>
  );
}
