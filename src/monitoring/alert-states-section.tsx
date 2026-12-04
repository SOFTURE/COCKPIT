"use client";

// The Monitoring tab's alert rules section (MON-3) on the client: it reads the alerts route once on screen and again every
// minute while the page is visible, like the other sections (src/shell/use-visible-interval.ts), keeping the last list
// shown while a new read runs. Grafana's token stays on the server; the route answers rules, a link or a code.
import { Spinner } from "@softure-ai/theme-notion";
import { formatMessage } from "@softure-ai/core";
import { BellOff, FolderSearch, TriangleAlert } from "lucide-react";
import type { AppMessages } from "../../messages/index.ts";
import { EmptyState } from "../shell/empty-page.tsx";
import { OutboundLink } from "../shell/outbound-link.tsx";
import { useClientRead } from "../shell/use-client-read.ts";
import { useVisibleInterval } from "../shell/use-visible-interval.ts";
import { alertStatesAnswerSchema } from "./alert-states.ts";
import { AlertStatesList } from "./alert-states-list.tsx";
import { MONITORING_REFRESH_MS } from "./log-series-section.tsx";

export interface AlertStatesSectionProps {
  /** The alerts route of the project. */
  readonly url: string;
  readonly copy: AppMessages["monitoring"];
  readonly locale: string;
  readonly timeZone: string;
}

export function AlertStatesSection({ url, copy, locale, timeZone }: AlertStatesSectionProps) {
  const version = useVisibleInterval(MONITORING_REFRESH_MS);
  const read = useClientRead(url, alertStatesAnswerSchema, version);
  const alerts = copy.alerts;
  if (read.status === "loading") {
    return (
      <p role="status" data-alert-rules-state="loading" className="flex items-center gap-2 text-small text-muted-foreground">
        <Spinner aria-hidden="true" />
        {alerts.loading}
      </p>
    );
  }
  if (read.status === "failed") {
    return (
      <div data-alert-rules-state="failed">
        <EmptyState icon={TriangleAlert} title={alerts.failedTitle} description={alerts.failures.route} />
      </div>
    );
  }
  const answer = read.value;
  if (answer.kind === "failed") {
    return (
      <div data-alert-rules-state="failed" data-reason={answer.reason}>
        <EmptyState icon={TriangleAlert} title={alerts.failedTitle} description={alerts.failures[answer.reason]} />
      </div>
    );
  }
  if (answer.kind === "no_folder") {
    return (
      <div data-alert-rules-state="no-folder">
        <EmptyState icon={FolderSearch} title={copy.noFolderTitle} description={alerts.noFolderDescription} />
      </div>
    );
  }
  const times = new Intl.DateTimeFormat(locale, { timeStyle: "short", timeZone });
  const firing = answer.rules.filter((rule) => rule.state === "firing").length;
  return (
    <div data-alert-rules-state={answer.rules.length === 0 ? "empty" : "rules"} className="grid min-w-0 gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-small">
        <span data-alert-rules-count>{formatMessage(alerts.count, { count: String(answer.rules.length), firing: String(firing) })}</span>
        <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-muted-foreground">{formatMessage(copy.updatedAt, { time: times.format(answer.readAt) })}</span>
          <OutboundLink href={answer.alertsUrl} className="shrink-0 text-small" data-alert-rules-link="">
            {alerts.alertsLink}
          </OutboundLink>
        </span>
      </div>
      {answer.rules.length === 0 ? (
        <EmptyState icon={BellOff} title={alerts.emptyTitle} description={alerts.emptyDescription} />
      ) : (
        <AlertStatesList rules={answer.rules} copy={alerts} locale={locale} timeZone={timeZone} />
      )}
    </div>
  );
}
