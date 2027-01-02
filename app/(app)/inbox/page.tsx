// The inbox (FR-4): every entry waiting for the owner across the watched projects, oldest first, answered in place
// (FR-5), the answered ones the project still lists and the put-off ones, grouped into project tabs: All and one per
// project with a short code (`?project=owner/name`); inside a project tab the rows drop the project name. The answers
// whose entry has left its project's queue are a quiet link in the header (Answered earlier, `/inbox/history`); the
// old `?view=answered` address redirects there.
import { requireUser } from "@softure-ai/auth/next";
import { List } from "@softure-ai/theme-notion";
import { FolderGit2, History, Inbox } from "lucide-react";
import { redirect } from "next/navigation";
import { AppLink } from "../../../src/shell/app-link.tsx";
import { fillMessage, getMessages } from "../../../messages/index.ts";
import config from "../../../softure.config.ts";
import { PageLayout } from "../../../src/shell/page-layout.tsx";
import { CiBudgetNotice } from "../../../src/ci-usage/ci-budget-notice.tsx";
import { loadThresholdNotice } from "../../../src/ci-usage/load-ci-usage.ts";
import { InboxRow } from "../../../src/inbox/inbox-row.tsx";
import { getInboxSection } from "../../../src/inbox/build-inbox.ts";
import { ALL_TAB_KEY, buildInboxTabs } from "../../../src/inbox/inbox-tabs.ts";
import { INBOX_HISTORY_PATH, isLegacyHistoryView } from "../../../src/inbox/inbox-view.ts";
import { loadInbox } from "../../../src/inbox/load-inbox.ts";
import { createStampDateFormatter, createTimeFormatter } from "../../../src/projects/format-time.ts";
import { loadScanStatus } from "../../../src/scan/scan-status.ts";
import { SectionCard } from "../../../src/shell/section-card.tsx";
import { EmptyState } from "../../../src/shell/empty-page.tsx";
import { ActionLink } from "../../../src/shell/action-link.tsx";
import { PageTabs } from "../../../src/shell/page-tabs.tsx";
import { confirmCiBudgetAction } from "../ci-usage/actions.ts";
import { retryIssueWakeAction } from "../routines/actions.ts";
import { answerEntryAction } from "./answer/actions.ts";

export default async function InboxPage({ searchParams }: {
  readonly searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}) {
  await requireUser();
  const query = await searchParams;
  if (isLegacyHistoryView(query.view)) {
    redirect(INBOX_HISTORY_PATH);
  }
  const messages = getMessages(config.locale);
  const copy = messages.inbox;
  const [inbox, scan, notice] = await Promise.all([loadInbox(), loadScanStatus(), loadThresholdNotice()]);
  const formatTime = createTimeFormatter(config.locale, config.timezone);
  const formatDay = createStampDateFormatter(config.locale, config.timezone);
  const wake = { copy: messages.wake, retryAction: retryIssueWakeAction, formatTime };
  const requested = query.project;
  const tabs = buildInboxTabs({ basePath: "/inbox", requested: typeof requested === "string" ? requested : undefined, rows: inbox.rows });
  const shownProject = tabs.current === ALL_TAB_KEY ? null : tabs.current;
  const isShown = (projectName: string): boolean => shownProject === null || projectName === shownProject;
  const rows = inbox.rows.filter((row) => isShown(row.projectName));
  // One definition of "waiting" for the tabs, this heading and the sidebar badge (getInboxSection).
  const waiting = rows.filter((row) => getInboxSection(row) === "waiting");
  const answered = rows.filter((row) => getInboxSection(row) === "answered");
  const deferred = rows.filter((row) => getInboxSection(row) === "deferred");
  const lastScan = scan.lastSucceededAt === null ? copy.neverScanned : fillMessage(copy.lastScan, { time: formatTime(scan.lastSucceededAt) });
  const waitingDescription =
    shownProject === null ? (
      lastScan
    ) : (
      <>
        <AppLink href={`/projects/${shownProject}`} className="font-medium text-foreground hover:underline">
          {shownProject}
        </AppLink>
        {` · ${lastScan}`}
      </>
    );
  return (
    <PageLayout
      title={copy.title}
      description={copy.description}
      actionsPlacement="title-row"
      actions={
        <ActionLink href={INBOX_HISTORY_PATH}>
          <History aria-hidden="true" />
          {copy.historyLink}
        </ActionLink>
      }
    >
      {notice === null ? null : <CiBudgetNotice notice={notice} copy={messages.ciUsage} locale={config.locale} action={confirmCiBudgetAction} />}
      {inbox.rows.length === 0 ? null : (
        <PageTabs
          label={copy.tabsLabel}
          current={tabs.current}
          tabs={tabs.tabs.map((tab) => ({
            key: tab.key,
            label: tab.label ?? copy.allTab,
            href: tab.href,
            icon: tab.projectName === null ? Inbox : FolderGit2,
            count: tab.count,
          }))}
        />
      )}
      {waiting.length === 0 ? (
        <EmptyState icon={Inbox} title={copy.emptyTitle} description={`${copy.emptyDescription} ${lastScan}`} />
      ) : (
        <SectionCard id="waiting-heading" title={copy.waitingTitle} count={waiting.length} description={waitingDescription}>
          <List aria-label={copy.listLabel} density="roomy">
            {waiting.map((row) => (
              <InboxRow key={`${row.projectKey}:${row.entry.id}`} row={row} copy={copy} answerAction={answerEntryAction} showProject={shownProject === null} wake={wake} formatDay={formatDay} />
            ))}
          </List>
        </SectionCard>
      )}
      {answered.length === 0 ? null : (
        <SectionCard id="answered-heading" title={copy.answeredTitle} count={answered.length} description={copy.answeredHint}>
          <List aria-label={copy.answeredLabel} density="roomy">
            {answered.map((row) => (
              <InboxRow key={`${row.projectKey}:${row.entry.id}`} row={row} copy={copy} answerAction={answerEntryAction} showProject={shownProject === null} wake={wake} formatDay={formatDay} />
            ))}
          </List>
        </SectionCard>
      )}
      {deferred.length === 0 ? null : (
        <SectionCard id="deferred-heading" title={copy.deferredTitle} count={deferred.length} description={copy.deferredHint}>
          <List aria-label={copy.deferredLabel} density="roomy">
            {deferred.map((row) => (
              <InboxRow key={`${row.projectKey}:${row.entry.id}`} row={row} copy={copy} answerAction={answerEntryAction} showProject={shownProject === null} formatDay={formatDay} />
            ))}
          </List>
        </SectionCard>
      )}
    </PageLayout>
  );
}
