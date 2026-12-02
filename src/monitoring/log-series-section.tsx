"use client";

// The Monitoring tab's chart section (MON-1) on the client: it reads the series route once on screen and again every
// minute while the page is visible (src/shell/use-visible-interval.ts), keeping the last chart shown while a new read
// runs. Grafana's URL and token stay on the server; the route answers counts or a code.
import { Spinner } from "@softure-ai/theme-notion";
import { formatMessage } from "@softure-ai/core";
import { CircleCheck, FolderSearch, PlugZap, TriangleAlert } from "lucide-react";
import type { AppMessages } from "../../messages/index.ts";
import { EmptyState } from "../shell/empty-page.tsx";
import { useClientRead } from "../shell/use-client-read.ts";
import { useVisibleInterval } from "../shell/use-visible-interval.ts";
import { isQuietWindow, logSeriesAnswerSchema } from "./log-series.ts";
import { LogSeriesChart } from "./log-series-chart.tsx";

/** How often the tab reads the logs again while it is on screen. */
export const MONITORING_REFRESH_MS = 60_000;

export interface LogSeriesSectionProps {
  /** The series route for the shown window. */
  readonly url: string;
  readonly copy: AppMessages["monitoring"];
  readonly locale: string;
  readonly timeZone: string;
}

export function LogSeriesSection({ url, copy, locale, timeZone }: LogSeriesSectionProps) {
  const version = useVisibleInterval(MONITORING_REFRESH_MS);
  const read = useClientRead(url, logSeriesAnswerSchema, version);
  if (read.status === "loading") {
    return (
      <p role="status" data-monitoring-state="loading" className="flex items-center gap-2 text-small text-muted-foreground">
        <Spinner aria-hidden="true" />
        {copy.loading}
      </p>
    );
  }
  if (read.status === "failed") {
    return (
      <div data-monitoring-state="failed">
        <EmptyState icon={TriangleAlert} title={copy.failedTitle} description={copy.failures.route} />
      </div>
    );
  }
  const answer = read.value;
  if (answer.kind === "failed") {
    return (
      <div data-monitoring-state="failed" data-reason={answer.reason}>
        <EmptyState icon={TriangleAlert} title={copy.failedTitle} description={copy.failures[answer.reason]} />
      </div>
    );
  }
  if (answer.kind === "no_folder") {
    return (
      <div data-monitoring-state="no-folder">
        <EmptyState icon={FolderSearch} title={copy.noFolderTitle} description={copy.noFolderDescription} />
      </div>
    );
  }
  if (answer.kind === "logs_not_configured") {
    return (
      <div data-monitoring-state="logs-not-configured">
        <EmptyState icon={PlugZap} title={copy.logsNotConfiguredTitle} description={copy.logsNotConfiguredDescription} />
      </div>
    );
  }
  const span = copy.spans[answer.window];
  if (isQuietWindow(answer.points)) {
    return (
      <div data-monitoring-state="empty" data-window={answer.window}>
        <EmptyState icon={CircleCheck} title={copy.emptyTitle} description={formatMessage(copy.emptyDescription, { window: span })} />
      </div>
    );
  }
  const totals = answer.points.reduce((sum, point) => ({ error: sum.error + point.error, warn: sum.warn + point.warn }), { error: 0, warn: 0 });
  const counts = new Intl.NumberFormat(locale);
  const times = new Intl.DateTimeFormat(locale, { timeStyle: "short", timeZone });
  return (
    <div data-monitoring-state="series" data-window={answer.window} className="grid min-w-0 gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-small">
        <span data-monitoring-totals>{formatMessage(copy.totals, { error: counts.format(totals.error), warn: counts.format(totals.warn), window: span })}</span>
        <span className="text-muted-foreground" data-monitoring-read-at={answer.readAt}>
          {formatMessage(copy.updatedAt, { time: times.format(answer.readAt) })}
        </span>
      </div>
      <LogSeriesChart
        title={formatMessage(copy.chartTitle, { window: span })}
        points={answer.points}
        window={answer.window}
        copy={copy}
        locale={locale}
        timeZone={timeZone}
      />
    </div>
  );
}
