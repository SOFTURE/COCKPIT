// The inbox (FR-4): every entry waiting for the owner across the watched projects, oldest first, answered in place
// (FR-5), the answered ones the project still lists, and the answers whose entry has left its project's queue. The entries are grouped into tabs: All and one per
// project with a short code (`?project=owner/name`); inside a project tab the rows drop the project name.
import { requireUser } from "@softure-ai/auth/next";
import { List } from "@softure-ai/theme-notion";
import { FolderGit2, Inbox } from "lucide-react";
import { AppLink } from "../../../src/shell/app-link.tsx";
import { fillMessage, getMessages } from "../../../messages/index.ts";
import config from "../../../softure.config.ts";
import { PageLayout } from "../../../src/shell/page-layout.tsx";
import { AnsweredEarlierRow } from "../../../src/inbox/answered-earlier-row.tsx";
import { InboxRow } from "../../../src/inbox/inbox-row.tsx";
import { getInboxSection } from "../../../src/inbox/build-inbox.ts";
import { ALL_TAB_KEY, buildInboxTabs } from "../../../src/inbox/inbox-tabs.ts";
import { loadInbox } from "../../../src/inbox/load-inbox.ts";
import { createStampDateFormatter, createTimeFormatter } from "../../../src/projects/format-time.ts";
import { loadScanStatus } from "../../../src/scan/scan-status.ts";
import { SectionCard } from "../../../src/shell/section-card.tsx";
import { EmptyState } from "../../../src/shell/empty-page.tsx";
import { PageTabs } from "../../../src/shell/page-tabs.tsx";
import { retryIssueWakeAction } from "../routines/actions.ts";
import { answerEntryAction } from "./answer/actions.ts";

export default async function InboxPage({ searchParams }: {
  readonly searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}) {
  await requireUser();
  const messages = getMessages(config.locale);
  const copy = messages.inbox;
  const [inbox, scan, query] = await Promise.all([loadInbox(), loadScanStatus(), searchParams]);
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
  const history = inbox.history.filter((answer) => isShown(answer.projectName));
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
    <PageLayout title={copy.title} description={copy.description}>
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
      {history.length === 0 ? null : (
        <SectionCard id="answered-earlier" title={copy.historyTitle} description={copy.historyHint}>
          <List aria-label={copy.historyLabel} density="roomy">
            {history.map((answer) => (
              <AnsweredEarlierRow key={`${answer.projectName}#${String(answer.issueNumber)}`} answer={answer} copy={copy} />
            ))}
          </List>
        </SectionCard>
      )}
    </PageLayout>
  );
}
