// A watched project's page (FR-10): its active roadmap items with their stages, queued roadmaps, open changes, the
// owner's entries for this project (answered as in the inbox, first when there are any), links to the repository and to its history (FR-11),
// and its health from observability and its deploy state when it reports them (FR-17), the routines COCKPIT fires
// after it opens a cockpit issue there (CT-10), its own settings, today its group (CT-31), and its logs live from
// Grafana on Monitoring (MON-1). A broken project opens on its Error tab, which names every reason with its evidence from the overview's own row (RP-1) and asks the project to
// fix itself with one cockpit issue (RP-2).
// The sections are tabs with icons and counters (CT-5); the shown tab lives in the address (`?tab=`).
import { ADMIN_ROLE } from "@softure-ai/auth";
import { hasRole, requireUser } from "@softure-ai/auth/next";
import { Activity, ChartLine, FileQuestion, GitPullRequestArrow, History, Inbox, Map as MapIcon, Settings, Zap } from "lucide-react";
import { notFound } from "next/navigation";
import { fillMessage, getMessages } from "../../../../../messages/index.ts";
import config from "../../../../../softure.config.ts";
import { PageLayout } from "../../../../../src/shell/page-layout.tsx";
import { DeployDetails } from "../../../../../src/adapters/deploy/deploy-details.tsx";
import { loadProjectDeploy } from "../../../../../src/adapters/deploy/load-deploy.ts";
import { HealthDetails } from "../../../../../src/adapters/observability/health-chip.tsx";
import { loadProjectHealth } from "../../../../../src/adapters/observability/load-health.ts";
import { loadProjectLogErrors } from "../../../../../src/adapters/log-errors/load-log-errors.ts";
import { getGrafanaSource } from "../../../../../src/adapters/observability/observability-adapter.ts";
import { MONITORING_WINDOW_PARAM, parseMonitoringWindow } from "../../../../../src/monitoring/log-series.ts";
import { MonitoringTab } from "../../../../../src/monitoring/monitoring-tab.tsx";
import { DriftNotice } from "../../../../../src/drift/drift-flags.tsx";
import { parseRepositoryAddress } from "../../../../../src/forge/repository-name.ts";
import { countWaitingRows } from "../../../../../src/inbox/build-inbox.ts";
import { loadInbox } from "../../../../../src/inbox/load-inbox.ts";
import { describeUnreleasedChanges } from "../../../../../src/overview/describe-overview-row.ts";
import { loadOverview } from "../../../../../src/overview/load-overview.ts";
import { buildErrorReasons } from "../../../../../src/project-page/error-reasons.ts";
import { ErrorTab } from "../../../../../src/project-page/error-tab.tsx";
import { loadOpenRepair } from "../../../../../src/project-page/load-open-repair.ts";
import { RepairForm } from "../../../../../src/project-page/repair-form.tsx";
import { loadProjectPage } from "../../../../../src/project-page/load-project-page.ts";
import { buildProjectTabs, type ProjectTabKey } from "../../../../../src/project-page/project-tabs.ts";
import { ActionLink } from "../../../../../src/shell/action-link.tsx";
import {
  ChangesSection,
  EntriesSection,
  QueuedSection,
  RoadmapSection,
} from "../../../../../src/project-page/project-page-sections.tsx";
import { ProjectSettingsSection } from "../../../../../src/project-page/project-settings-section.tsx";
import { describeHealthSettingSource } from "../../../../../src/project-page/health-setting-source.ts";
import { loadHealthFolderSetting } from "../../../../../src/project-page/load-health-folder.ts";
import { createStampDateFormatter, createTimeFormatter } from "../../../../../src/projects/format-time.ts";
import { createGroupCollator } from "../../../../../src/projects/group-projects.ts";
import { loadProjectGroups } from "../../../../../src/projects/load-project-groups.ts";
import { loadWatchedRepositories } from "../../../../../src/projects/load-repositories.ts";
import { getRepositoryAccessStatus } from "../../../../../src/projects/repository-copy.ts";
import { RepositoryStatus } from "../../../../../src/projects/repository-status.tsx";
import { ReadStatus } from "../../../../../src/scan/read-status.tsx";
import { EmptyState } from "../../../../../src/shell/empty-page.tsx";
import { PageTabs, TabPanel } from "../../../../../src/shell/page-tabs.tsx";
import { tabHref } from "../../../../../src/shell/pick-tab.ts";
import { SectionCard } from "../../../../../src/shell/section-card.tsx";
import { loadProjectRoutines } from "../../../../../src/routines/load-routines.ts";
import { RoutinesSection } from "../../../../../src/routines/routines-section.tsx";
import { STATUS_LOOKS } from "../../../../../src/status/status-look.ts";
import { answerEntryAction } from "../../../inbox/answer/actions.ts";
import {
  addRoutineAction,
  deleteRoutineAction,
  replaceRoutineTokenAction,
  retryIssueWakeAction,
  setRoutineEnabledAction,
  testRoutineAction,
} from "../../../routines/actions.ts";
import { askRepairAction, setHealthFolderAction, setProjectGroupAction } from "./actions.ts";

const TAB_ICONS = {
  error: STATUS_LOOKS.broken.icon,
  waiting: Inbox,
  roadmaps: MapIcon,
  changes: GitPullRequestArrow,
  routines: Zap,
  production: Activity,
  monitoring: ChartLine,
  settings: Settings,
} as const satisfies Record<ProjectTabKey, unknown>;

export default async function ProjectPage({ params, searchParams }: {
  readonly params: Promise<{ owner: string; name: string }>;
  readonly searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}) {
  await requireUser();
  const [{ owner, name }, query] = await Promise.all([params, searchParams]);
  const parsed = parseRepositoryAddress({ owner, name });
  if (!parsed.ok) {
    notFound();
  }
  const repository = (await loadWatchedRepositories()).find((candidate) => candidate.key === parsed.value.key);
  if (repository === undefined) {
    notFound();
  }
  const [page, overview, health, logErrors, deploy, routines, groups, isAdmin] = await Promise.all([
    loadProjectPage(repository),
    // The overview the layout already built (cached per request): the project's status comes from its own row.
    loadInbox().then(loadOverview),
    loadProjectHealth(repository.key),
    loadProjectLogErrors(repository.key),
    loadProjectDeploy(repository.key),
    loadProjectRoutines(repository.key),
    loadProjectGroups(),
    hasRole(ADMIN_ROLE),
  ]);
  const messages = getMessages(config.locale);
  const copy = messages.projectPage;
  const scanCopy = messages.scan;
  const formatTime = createTimeFormatter(config.locale, config.timezone);
  const access = getRepositoryAccessStatus(repository);
  const requested = query.tab;
  const row = overview.rows.find((candidate) => candidate.key === repository.key);
  const unreleased = row === undefined ? null : describeUnreleasedChanges(messages.overview, config.locale, { autoDeploy: row.freshness?.autoDeploy, unreleased: row.unreleased });
  const errorReasons = row === undefined ? [] : buildErrorReasons(row, page.failure);
  const basePath = `/projects/${repository.fullName}`;
  const tabs = buildProjectTabs({
    basePath,
    requested: typeof requested === "string" ? requested : undefined,
    brokenReasons: errorReasons.length,
    entries: countWaitingRows(page.entries),
    roadmaps: page.state === null ? null : (page.state.activeRoadmap === null ? 0 : 1) + page.state.queued.length,
    changes: page.state === null ? null : page.state.openChanges.length,
    routines: routines.routines.length,
    hasProduction: health.kind !== "none" || logErrors.kind !== "none" || deploy.kind !== "none",
    // Monitoring reads Grafana live from its own route, so only the configuration decides it, never a stored read.
    hasMonitoring: getGrafanaSource(process.env) !== null,
    hasSettings: isAdmin,
  });
  // The open repair issue only while the Error tab is shown: one forge call, never on the other tabs (RP-2).
  const openRepair = tabs.current === "error" ? await loadOpenRepair(repository.fullName) : null;
  // The health folder setting only on the Settings tab, which only an admin sees (GH-2).
  const healthFolder = tabs.current === "settings" ? await loadHealthFolderSetting(repository.key) : null;
  return (
    <PageLayout
      title={repository.fullName}
      crumbsLabel={messages.projectPage.crumbsLabel}
      crumbs={[{ label: messages.projectPage.crumbProjects, href: "/projects" }, { label: repository.fullName }]}
      description={copy.description}
      actions={
        <>
          <ActionLink href={`/projects/${repository.fullName}/history`}>
            <History aria-hidden="true" />
            {copy.openHistory}
          </ActionLink>
          <ActionLink href={page.links.repository} isExternal>
            {copy.openRepository}
          </ActionLink>
        </>
      }
      status={
        <>
          <ReadStatus status={page.readStatus} copy={scanCopy} />
          {/* The access check of Settings, only when it found a missing permission: a readable one repeats the read status. */}
          {access === "missing_permissions" ? <RepositoryStatus status={access} copy={messages.repositories} /> : null}
          <span className="text-muted-foreground">{page.readAt === null ? copy.neverRead : fillMessage(copy.readAt, { time: formatTime(page.readAt) })}</span>
          {page.state === null ? null : <span className="text-muted-foreground">{fillMessage(copy.stateUpdated, { date: createStampDateFormatter(config.locale, config.timezone)(page.state.updatedAt) })}</span>}
          {unreleased === null ? null : (
            <span className="text-muted-foreground" data-unreleased="">
              {unreleased}
            </span>
          )}
        </>
      }
    >
      <DriftNotice drift={page.drift} copy={messages.drift} />
      <PageTabs
        label={copy.tabsLabel}
        current={tabs.current}
        tabs={tabs.tabs.map((tab) => ({ key: tab.key, label: copy.tabs[tab.key], href: tab.href, icon: TAB_ICONS[tab.key], count: tab.count }))}
      />
      <TabPanel current={tabs.current}>
        {tabs.current === "error" ? (
          <ErrorTab
            reasons={errorReasons}
            copy={{ projectPage: copy, overview: messages.overview, scan: scanCopy }}
            formatTime={formatTime}
            productionHref={tabHref(basePath, "production")}
            action={<RepairForm copy={copy.errorTab.repair} repositoryKey={repository.key} projectName={repository.fullName} open={openRepair} action={askRepairAction} />}
          />
        ) : null}
        {tabs.current === "waiting" ? (
          <EntriesSection
            page={page}
            copy={copy}
            inboxCopy={messages.inbox}
            answerAction={answerEntryAction}
            wake={{ copy: messages.wake, retryAction: retryIssueWakeAction, formatTime }}
            formatDay={createStampDateFormatter(config.locale, config.timezone)}
          />
        ) : null}
        {(tabs.current === "roadmaps" || tabs.current === "changes") && page.state === null ? (
          <EmptyState icon={FileQuestion} title={copy.noStateTitle} description={copy.noStateDescription} />
        ) : null}
        {tabs.current === "roadmaps" && page.state !== null ? (
          <>
            <RoadmapSection roadmap={page.state.activeRoadmap} copy={copy} statusCopy={messages.roadmapView} />
            <QueuedSection queued={page.state.queued} copy={copy} />
          </>
        ) : null}
        {tabs.current === "changes" && page.state !== null ? <ChangesSection changes={page.state.openChanges} copy={copy} /> : null}
        {tabs.current === "routines" ? (
          <RoutinesSection
            tab={routines}
            canManage={isAdmin}
            repositoryKey={repository.key}
            fullName={repository.fullName}
            messages={messages}
            formatTime={formatTime}
            actions={{
              add: addRoutineAction,
              replaceToken: replaceRoutineTokenAction,
              test: testRoutineAction,
              setEnabled: setRoutineEnabledAction,
              remove: deleteRoutineAction,
              retry: retryIssueWakeAction,
            }}
          />
        ) : null}
        {tabs.current === "production" ? (
          <SectionCard id="production" title={copy.productionTitle} description={copy.productionHint}>
            <div className="grid gap-4">
              <HealthDetails health={health} copy={messages.health} logErrors={logErrors} logErrorsCopy={messages.logErrors} />
              <DeployDetails deploy={deploy} copy={messages.deploy} formatTime={formatTime} />
            </div>
          </SectionCard>
        ) : null}
        {tabs.current === "monitoring" ? (
          <MonitoringTab
            fullName={repository.fullName}
            window={parseMonitoringWindow(query[MONITORING_WINDOW_PARAM])}
            copy={messages.monitoring}
            locale={config.locale}
            timeZone={config.timezone}
          />
        ) : null}
        {tabs.current === "settings" && healthFolder !== null ? (
          <ProjectSettingsSection
            repositoryKey={repository.key}
            groupId={repository.groupId}
            groups={groups}
            collator={createGroupCollator(config.locale)}
            copy={messages.projectSettings}
            action={setProjectGroupAction}
            health={{
              setting: healthFolder,
              source: describeHealthSettingSource({ settings: messages.projectSettings.health, health: messages.health }, healthFolder, health),
              action: setHealthFolderAction,
            }}
          />
        ) : null}
      </TabPanel>
    </PageLayout>
  );
}
