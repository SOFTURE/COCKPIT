"use client";

// The Monitoring tab's log lines section (MON-2) on the client: it reads the lines route once on screen and again every
// minute while the page is visible, like the chart (src/shell/use-visible-interval.ts), keeping the last list shown
// while a new read runs. Grafana's token stays on the server; the route answers lines, a link or a code.
import { Spinner } from "@softure-ai/theme-notion";
import { formatMessage } from "@softure-ai/core";
import { CircleCheck, FolderSearch, PlugZap, TriangleAlert } from "lucide-react";
import type { AppMessages } from "../../messages/index.ts";
import { EmptyState } from "../shell/empty-page.tsx";
import { OutboundLink } from "../shell/outbound-link.tsx";
import { useClientRead } from "../shell/use-client-read.ts";
import { useVisibleInterval } from "../shell/use-visible-interval.ts";
import { logLinesAnswerSchema } from "./log-lines.ts";
import { LogLinesList } from "./log-lines-list.tsx";
import { MONITORING_REFRESH_MS } from "./log-series-section.tsx";

export interface LogLinesSectionProps {
  /** The lines route for the shown window. */
  readonly url: string;
  readonly copy: AppMessages["monitoring"];
  readonly locale: string;
  readonly timeZone: string;
}

export function LogLinesSection({ url, copy, locale, timeZone }: LogLinesSectionProps) {
  const version = useVisibleInterval(MONITORING_REFRESH_MS);
  const read = useClientRead(url, logLinesAnswerSchema, version);
  if (read.status === "loading") {
    return (
      <p role="status" data-log-lines-state="loading" className="flex items-center gap-2 text-small text-muted-foreground">
        <Spinner aria-hidden="true" />
        {copy.loading}
      </p>
    );
  }
  if (read.status === "failed") {
    return (
      <div data-log-lines-state="failed">
        <EmptyState icon={TriangleAlert} title={copy.failedTitle} description={copy.failures.route} />
      </div>
    );
  }
  const answer = read.value;
  if (answer.kind === "failed") {
    return (
      <div data-log-lines-state="failed" data-reason={answer.reason}>
        <EmptyState icon={TriangleAlert} title={copy.failedTitle} description={copy.failures[answer.reason]} />
      </div>
    );
  }
  if (answer.kind === "no_folder") {
    return (
      <div data-log-lines-state="no-folder">
        <EmptyState icon={FolderSearch} title={copy.noFolderTitle} description={copy.noFolderDescription} />
      </div>
    );
  }
  if (answer.kind === "logs_not_configured") {
    return (
      <div data-log-lines-state="logs-not-configured">
        <EmptyState icon={PlugZap} title={copy.logsNotConfiguredTitle} description={copy.logsNotConfiguredDescription} />
      </div>
    );
  }
  const span = copy.spans[answer.window];
  const times = new Intl.DateTimeFormat(locale, { timeStyle: "short", timeZone });
  return (
    <div data-log-lines-state={answer.lines.length === 0 ? "empty" : "lines"} data-window={answer.window} className="grid min-w-0 gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-small">
        <span data-log-lines-count>{formatMessage(copy.lines.count, { count: String(answer.lines.length), window: span })}</span>
        <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-muted-foreground">{formatMessage(copy.updatedAt, { time: times.format(answer.readAt) })}</span>
          <OutboundLink href={answer.exploreUrl} className="shrink-0 text-small" data-log-lines-explore="">
            {copy.lines.exploreLink}
          </OutboundLink>
        </span>
      </div>
      {answer.lines.length === 0 ? (
        <EmptyState icon={CircleCheck} title={copy.emptyTitle} description={formatMessage(copy.emptyDescription, { window: span })} />
      ) : (
        <LogLinesList lines={answer.lines} copy={copy.lines} levels={copy.series} locale={locale} timeZone={timeZone} />
      )}
    </div>
  );
}
