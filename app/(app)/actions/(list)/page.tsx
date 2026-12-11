// Actions: run one workflow in many projects (WD-1..WD-3, moved out of Broadcast), and see every run sent so far with
// how far it got. "Run" and "Runs" are tabs (the shown tab lives in the address, `?tab=`), laid out like Broadcast: the
// form in one section card, the runs as theme list rows that open the run's page, with a delete in the row. Only an
// admin runs a workflow (#318): a teammate gets the Runs tab alone.
import { ADMIN_ROLE } from "@softure-ai/auth";
import { hasRole, requireUser } from "@softure-ai/auth/next";
import { List, ListEntry, ListItem } from "@softure-ai/theme-notion";
import { History, Play } from "lucide-react";
import { randomUUID } from "node:crypto";
import { fillMessage, getMessages } from "../../../../messages/index.ts";
import config from "../../../../softure.config.ts";
import { BroadcastKindBadge } from "../../../../src/broadcast/broadcast-kind-badge.tsx";
import { BroadcastOriginBadge } from "../../../../src/broadcast/broadcast-origin-badge.tsx";
import { ACTIONS_PAGE, getBroadcastPath } from "../../../../src/broadcast/broadcast-path.ts";
import { getBroadcastSummary } from "../../../../src/broadcast/broadcast-summary.ts";
import { canDeleteBroadcast } from "../../../../src/broadcast/broadcast-delete-scope.ts";
import { DeleteBroadcastButton } from "../../../../src/broadcast/delete-broadcast-button.tsx";
import { loadBroadcasts } from "../../../../src/broadcast/load-broadcasts.ts";
import { createTimeFormatter } from "../../../../src/projects/format-time.ts";
import { createGroupCollator, groupProjects } from "../../../../src/projects/group-projects.ts";
import { loadProjectGroups } from "../../../../src/projects/load-project-groups.ts";
import { loadWatchedRepositories } from "../../../../src/projects/load-repositories.ts";
import { AppLink } from "../../../../src/shell/app-link.tsx";
import { PageLayout } from "../../../../src/shell/page-layout.tsx";
import { PageTabs, TabPanel } from "../../../../src/shell/page-tabs.tsx";
import { pickTab, tabHref } from "../../../../src/shell/pick-tab.ts";
import { SectionCard } from "../../../../src/shell/section-card.tsx";
import { WorkflowRunForm } from "../../../../src/workflow-run/workflow-run-form.tsx";
import { deleteBroadcastAction } from "../../broadcast/actions.ts";
import { runWorkflowAction } from "../actions.ts";

const TAB_KEYS = ["new", "runs"] as const;
const RUNS_ONLY = ["runs"] as const;

export default async function ActionsPage({ searchParams }: {
  readonly searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}) {
  const user = await requireUser();
  const messages = getMessages(config.locale);
  const copy = messages.actions;
  const broadcastCopy = messages.broadcast;
  const [repositories, groups, broadcasts, query, isAdmin] = await Promise.all([
    loadWatchedRepositories(),
    loadProjectGroups(),
    loadBroadcasts(),
    searchParams,
    hasRole(ADMIN_ROLE),
  ]);
  // A teammate deletes only the runs they sent; an admin any (the action checks it again).
  const deleter = { userId: user.id, isAdmin };
  const runs = broadcasts.filter((broadcast) => broadcast.kind === "workflow");
  const formatTime = createTimeFormatter(config.locale, config.timezone);
  const tabKeys = isAdmin ? TAB_KEYS : RUNS_ONLY;
  const current = pickTab(tabKeys, typeof query.tab === "string" ? query.tab : undefined, tabKeys[0]);
  return (
    <PageLayout title={copy.title} description={copy.description}>
      <PageTabs
        label={copy.tabsLabel}
        current={current}
        tabs={[
          ...(isAdmin ? [{ key: "new", label: copy.tabs.new, href: tabHref(ACTIONS_PAGE, "new"), icon: Play }] : []),
          { key: "runs", label: copy.tabs.runs, href: tabHref(ACTIONS_PAGE, "runs"), icon: History, count: runs.length },
        ]}
      />
      <TabPanel current={current}>
        {current === "new" ? (
          <SectionCard id="actions-run-heading" title={copy.composeHeading} description={broadcastCopy.workflow.composeHint}>
            {repositories.length === 0 ? (
              <p className="text-small text-muted-foreground">{broadcastCopy.noProjects}</p>
            ) : (
              <WorkflowRunForm
                copy={broadcastCopy}
                actionsCopy={copy}
                // A new id per page view: a resubmitted form is the same run, a new page is a new one.
                runId={randomUUID()}
                sections={groupProjects(
                  repositories.map((repository) => ({ key: repository.key, fullName: repository.fullName, groupId: repository.groupId })),
                  groups,
                  { collator: createGroupCollator(config.locale) },
                )}
                action={runWorkflowAction}
              />
            )}
          </SectionCard>
        ) : (
          <SectionCard id="actions-runs-heading" title={copy.historyHeading} count={runs.length}>
            {runs.length === 0 ? (
              <p className="text-small text-muted-foreground">{copy.historyEmpty}</p>
            ) : (
              <List aria-label={copy.historyLabel} density="roomy">
                {runs.map((run) => (
                  <ListItem key={run.id}>
                    <ListEntry
                      title={run.title}
                      href={getBroadcastPath(run.kind, run.id)}
                      linkComponent={AppLink}
                      details={
                        <span className="text-small text-muted-foreground">
                          {getBroadcastSummary(broadcastCopy, run)}
                          {" · "}
                          {fillMessage(broadcastCopy.sentAt, { time: formatTime(run.createdAt) })}{" "}
                          <BroadcastKindBadge copy={broadcastCopy.kind} workflow={run.workflow} />
                          {run.origin === "panel" ? null : " "}
                          <BroadcastOriginBadge copy={broadcastCopy.origin} origin={run.origin} client={run.originClient} />
                        </span>
                      }
                      actions={
                        canDeleteBroadcast(deleter, run) ? (
                          <DeleteBroadcastButton
                            copy={{ ...broadcastCopy, deleteQuestion: copy.deleteQuestion, deleteHint: copy.deleteHint }}
                            broadcastId={run.id}
                            title={run.title}
                            action={deleteBroadcastAction}
                          />
                        ) : null
                      }
                    />
                  </ListItem>
                ))}
              </List>
            )}
          </SectionCard>
        )}
      </TabPanel>
    </PageLayout>
  );
}
