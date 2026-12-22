// One project of a broadcast (CT-18, CT-23): the send state and its fires on top of the right column; under them at
// most one inline control (Retry send when the send failed or is stuck, otherwise the Issue link) and the row menu with
// the rest (`pickSendControls`). The inline control is a plain link or form, so it works before the page's script runs.
// A dispatch's row (WD-1) says on which ref and when it ran, with a link to its run once known; its run's state (WD-3)
// sits beside the send state, as the project history shows runs. A failed one names the HTTP status next to the token.
// A project no longer watched has no Retry; its row says so where one would be.
import { Button, ListEntry, ListItem } from "@softure-ai/theme-notion";
import { RotateCw } from "lucide-react";
import type { ReactNode } from "react";
import { fillMessage, type AppMessages } from "../../messages/index.ts";
import { getRetryWakeFields, IssueFireBadges, RetryWakeForm } from "../routines/wake-chip.tsx";
import type { BroadcastKind } from "../../modules/projects/broadcasts.ts";
import { getFailureText } from "./failure-text.ts";
import { pickSendControls, type SendControl } from "./send-controls.ts";
import { SendRowMenu, type SendMenuItem } from "./send-row-menu.tsx";
import { RunResultBadge } from "../shell/run-result-badge.tsx";
import type { RunResult } from "../forge/runs.ts";
import type { DispatchRunState, SendView } from "./build-broadcast-view.ts";
import { SendStatus } from "./send-status.tsx";
import { OUTBOUND_ANCHOR } from "../shell/outbound-anchor.ts";
import { OutboundLink, OutboundLinkMark } from "../shell/outbound-link.tsx";

// 44 px on a phone, the theme's 28 px control from md up (as on Settings).
const CONTROL_SIZE = "md:h-7 md:px-2.5";

export interface SendRowActions {
  readonly retryFire: (formData: FormData) => Promise<void>;
  readonly retrySend: (formData: FormData) => Promise<void>;
}

export interface SendRowProps {
  readonly broadcastId: string;
  readonly send: SendView;
  /** The broadcast's kind: a dispatch's refusal reads differently from an issue's. */
  readonly kind: BroadcastKind;
  readonly messages: AppMessages;
  readonly actions: SendRowActions;
  /** Whether the viewer may retry the broadcast's sends at all: its sender or an admin (#319). */
  readonly canRetrySend: boolean;
  readonly formatTime: (date: Date) => string;
}

/** The run look of a dispatch's run: still on its way reads as running, a run not found as failed. */
const RUN_STATE_RESULTS: Readonly<Record<DispatchRunState, RunResult>> = {
  looking: "running",
  queued: "running",
  running: "running",
  passed: "passed",
  failed: "failed",
  cancelled: "cancelled",
  missing: "failed",
};

function getRetrySendFields(broadcastId: string, send: SendView): Readonly<Record<string, string>> {
  return { broadcastId, repository: send.key };
}

function InlineControl({ control, broadcastId, send, messages, actions }: Omit<SendRowProps, "formatTime" | "kind" | "canRetrySend"> & { readonly control: SendControl }): ReactNode {
  const copy = messages.broadcast;
  switch (control) {
    case "issue":
      return send.issueUrl === null || send.issueNumber === null ? null : (
        <Button asChild variant="outline" size="touch" className={CONTROL_SIZE}>
          <a href={send.issueUrl} {...OUTBOUND_ANCHOR}>
            <OutboundLinkMark href={send.issueUrl} />
            {fillMessage(copy.issue, { number: send.issueNumber })}
          </a>
        </Button>
      );
    case "retry-fire":
      return send.wake === null ? null : <RetryWakeForm wake={send.wake} copy={messages.wake} name={send.fullName} retryAction={actions.retryFire} />;
    case "retry-send":
      return (
        <form action={actions.retrySend} className="shrink-0">
          {Object.entries(getRetrySendFields(broadcastId, send)).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <Button type="submit" variant="outline" size="touch" className={CONTROL_SIZE} aria-label={fillMessage(copy.retryLabel, { name: send.fullName })}>
            <RotateCw aria-hidden="true" />
            {copy.retry}
          </Button>
        </form>
      );
  }
}

function toMenuItem(control: SendControl, broadcastId: string, send: SendView): SendMenuItem | null {
  switch (control) {
    case "issue":
      return send.issueUrl === null || send.issueNumber === null ? null : { kind: "issue", url: send.issueUrl, number: send.issueNumber };
    case "retry-fire":
      return send.wake === null ? null : { kind: "retry-fire", fields: getRetryWakeFields(send.wake) };
    case "retry-send":
      return { kind: "retry-send", fields: getRetrySendFields(broadcastId, send) };
  }
}

export function SendRow({ broadcastId, send, kind, messages, actions, canRetrySend, formatTime }: SendRowProps) {
  const copy = messages.broadcast;
  const failureText = getFailureText(copy, send, kind);
  const isFireRetryable = send.wake !== null && send.wake.canRetry;
  const isSendRetryable = send.state === "failed" || send.state === "sending";
  const controls = pickSendControls({
    hasIssue: send.issueUrl !== null && send.issueNumber !== null,
    canRetryFire: send.isWatched && isFireRetryable,
    canRetrySend: send.isWatched && canRetrySend && isSendRetryable,
  });
  const menuItems = controls.menu.flatMap((control) => toMenuItem(control, broadcastId, send) ?? []);
  return (
    <ListItem>
      <ListEntry
        title={send.fullName}
        data-send-row={send.key}
        details={
          <>
            {failureText === null ? null : <p className="text-small text-muted-foreground">{failureText}</p>}
            {send.isWatched || !(isFireRetryable || isSendRetryable) ? null : (
              <p className="text-small text-muted-foreground" data-send-unwatched>
                {copy.errors.retry_not_watched}
              </p>
            )}
            {send.dispatch === null ? null : (
              <p className="text-small text-muted-foreground" data-send-dispatch>
                {fillMessage(copy.dispatchedOn, { ref: send.dispatch.ref, time: formatTime(send.dispatch.at) })}
                {send.dispatch.run.url === null ? null : (
                  <>
                    {" · "}
                    <OutboundLink href={send.dispatch.run.url}>{copy.openRun}</OutboundLink>
                  </>
                )}
              </p>
            )}
            {send.failedAt === null ? null : (
              <p className="text-small text-muted-foreground">
                {[
                  ...(send.failureStatus === null ? [] : [fillMessage(copy.httpStatus, { status: send.failureStatus })]),
                  ...(send.failureToken === null ? [] : [fillMessage(copy.refusedToken, { token: send.failureToken })]),
                  fillMessage(copy.lastTried, { time: formatTime(send.failedAt) }),
                ].join(" · ")}
              </p>
            )}
          </>
        }
        status={
          <span className="contents" data-send-line>
            <SendStatus state={send.state} copy={copy} />
            {send.dispatch === null ? null : (
              <RunResultBadge result={RUN_STATE_RESULTS[send.dispatch.run.state]} data-dispatch-run={send.dispatch.run.state}>
                {copy.runStates[send.dispatch.run.state]}
              </RunResultBadge>
            )}
            {send.wake === null ? null : <IssueFireBadges wake={send.wake} copy={messages.wake} formatTime={formatTime} />}
          </span>
        }
        actions={
          controls.inline === null ? null : (
            <InlineControl control={controls.inline} broadcastId={broadcastId} send={send} messages={messages} actions={actions} />
          )
        }
        menu={
          menuItems.length === 0 ? null : (
            <SendRowMenu
              copy={{ moreActionsLabel: copy.moreActionsLabel, openIssue: copy.openIssue, retryFire: copy.retryFire, retrySend: copy.retrySend }}
              name={send.fullName}
              items={menuItems}
              retryFireAction={actions.retryFire}
              retrySendAction={actions.retrySend}
            />
          )
        }
      />
    </ListItem>
  );
}
