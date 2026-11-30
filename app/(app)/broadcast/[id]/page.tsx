// One broadcast (CV-1): its message and every project it went to, as sent (issue link), done (issue closed) or failed
// (reason and a retry that never creates a second issue); each issue shows its project's routine fires with a Retry (CT-10).
// A workflow broadcast (WD-1) shows the workflow and its inputs instead of the message, and each project as dispatched.
// Each project is one theme list row (`SendRow`): the send state and its fires on top of the right column, one inline
// control and the row menu under them (CT-23).
import { requireUser } from "@softure-ai/auth/next";
import { DetailTable, List } from "@softure-ai/theme-notion";
import { notFound } from "next/navigation";
import { fillMessage, getMessages } from "../../../../messages/index.ts";
import config from "../../../../softure.config.ts";
import { PageLayout } from "../../../../src/shell/page-layout.tsx";
import { BroadcastKindBadge } from "../../../../src/broadcast/broadcast-kind-badge.tsx";
import { BroadcastOriginBadge } from "../../../../src/broadcast/broadcast-origin-badge.tsx";
import { loadBroadcast } from "../../../../src/broadcast/load-broadcasts.ts";
import { retryIssueWakeAction } from "../../routines/actions.ts";
import { SendRow } from "../../../../src/broadcast/send-row.tsx";
import { createTimeFormatter } from "../../../../src/projects/format-time.ts";
import { SectionCard } from "../../../../src/shell/section-card.tsx";
import { retryBroadcastSendAction } from "../actions.ts";

export default async function BroadcastDetailPage({ params }: { readonly params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const broadcast = await loadBroadcast(id);
  if (broadcast === null) {
    notFound();
  }
  const messages = getMessages(config.locale);
  const copy = messages.broadcast;
  const formatTime = createTimeFormatter(config.locale, config.timezone);
  const time = formatTime(broadcast.createdAt);
  return (
    <PageLayout
      title={broadcast.title}
      crumbsLabel={copy.crumbsLabel}
      crumbs={[{ label: copy.back, href: "/broadcast" }, { label: broadcast.title }]}
      description={
        <>
          {broadcast.sentByName === null ? fillMessage(copy.sentAt, { time }) : fillMessage(copy.sentAtBy, { time, name: broadcast.sentByName })}
          {broadcast.workflow === null ? null : " "}
          <BroadcastKindBadge copy={copy.kind} workflow={broadcast.workflow} />
          {broadcast.origin === "panel" ? null : " "}
          <BroadcastOriginBadge copy={copy.origin} origin={broadcast.origin} client={broadcast.originClient} />
        </>
      }
    >
      {broadcast.workflow === null ? (
        <SectionCard id="broadcast-message-heading" title={copy.bodyLabel}>
          <p className="whitespace-pre-wrap break-words text-ui">{broadcast.body}</p>
        </SectionCard>
      ) : (
        <SectionCard id="broadcast-workflow-heading" title={copy.workflow.heading} description={copy.workflow.ref}>
          <DetailTable
            label={copy.workflow.heading}
            rows={[
              { key: "workflow", label: copy.workflow.label, value: <code className="break-all text-small">{broadcast.workflow.path}</code> },
              {
                key: "inputs",
                label: copy.workflow.inputsLabel,
                value:
                  Object.keys(broadcast.workflow.inputs).length === 0 ? (
                    copy.workflow.inputsNone
                  ) : (
                    <span className="grid gap-0.5" data-workflow-inputs>
                      {Object.entries(broadcast.workflow.inputs).sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => (
                        <code key={key} className="break-all text-small">{`${key}=${value}`}</code>
                      ))}
                    </span>
                  ),
              },
            ]}
          />
        </SectionCard>
      )}
      <SectionCard
        id="broadcast-projects-heading"
        title={copy.projectsLegend}
        count={broadcast.sends.length}
        description={`${fillMessage(copy.summary, {
          sent: broadcast.counts.sent + broadcast.counts.sending + broadcast.counts.dispatched,
          done: broadcast.counts.done,
          failed: broadcast.counts.failed,
        })}.${broadcast.workflow === null ? ` ${copy.doneHint}` : ""}`}
      >
        <List aria-label={copy.projectsLabel} density="roomy">
          {broadcast.sends.map((send) => (
            <SendRow
              key={send.key}
              broadcastId={broadcast.id}
              send={send}
              kind={broadcast.kind}
              messages={messages}
              actions={{ retryFire: retryIssueWakeAction, retrySend: retryBroadcastSendAction }}
              formatTime={formatTime}
            />
          ))}
        </List>
      </SectionCard>
    </PageLayout>
  );
}
