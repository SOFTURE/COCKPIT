// One broadcast's page body (CV-1), shared by Broadcast (`/broadcast/<id>`, a message) and Actions (`/actions/<id>`, a
// workflow run, WD-1): the message, or the workflow and its inputs; then every project it went to as one theme list row
// (`SendRow`): the send state and its fires on top of the right column, one inline control and the row menu under them
// (CT-23). Each page passes its own crumbs.
import { DetailTable, List } from "@softure-ai/theme-notion";
import { fillMessage, type AppMessages } from "../../messages/index.ts";
import { PageLayout } from "../shell/page-layout.tsx";
import { SectionCard } from "../shell/section-card.tsx";
import { BroadcastKindBadge } from "./broadcast-kind-badge.tsx";
import { BroadcastOriginBadge } from "./broadcast-origin-badge.tsx";
import { getBroadcastSummary } from "./broadcast-summary.ts";
import type { BroadcastView } from "./build-broadcast-view.ts";
import { SendRow, type SendRowActions } from "./send-row.tsx";

export interface BroadcastDetailProps {
  readonly broadcast: BroadcastView;
  readonly messages: AppMessages;
  /** The list page the crumbs lead back to. */
  readonly back: { readonly label: string; readonly href: string };
  /** How the projects list names itself to assistive technology. */
  readonly projectsLabel: string;
  readonly actions: SendRowActions;
  /** Whether the viewer may retry this broadcast's sends (`canRetryBroadcastSend`); the action checks it again. */
  readonly canRetrySend: boolean;
  readonly formatTime: (time: Date) => string;
}

export function BroadcastDetail({ broadcast, messages, back, projectsLabel, actions, canRetrySend, formatTime }: BroadcastDetailProps) {
  const copy = messages.broadcast;
  const time = formatTime(broadcast.createdAt);
  return (
    <PageLayout
      title={broadcast.title}
      crumbsLabel={copy.crumbsLabel}
      crumbs={[back, { label: broadcast.title }]}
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
        description={`${getBroadcastSummary(copy, broadcast)}.${broadcast.workflow === null ? ` ${copy.doneHint}` : ""}`}
      >
        <List aria-label={projectsLabel} density="roomy">
          {broadcast.sends.map((send) => (
            <SendRow
              key={send.key}
              broadcastId={broadcast.id}
              send={send}
              kind={broadcast.kind}
              messages={messages}
              actions={actions}
              canRetrySend={canRetrySend}
              formatTime={formatTime}
            />
          ))}
        </List>
      </SectionCard>
    </PageLayout>
  );
}
