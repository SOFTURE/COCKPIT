// A project's Monitoring tab (MON-3 the alert rules first, MON-1 the chart, MON-2 the log lines under it): its logs and alerts read live from
// Grafana by the tab's own client parts, never by the page. The window switch keeps the window in the address
// (`?window=7d`); every section reads the same window.
import { QuerySegmentedNav } from "@softure-ai/ui/next";
import type { AppMessages } from "../../messages/index.ts";
import { SectionCard } from "../shell/section-card.tsx";
import { AlertStatesSection } from "./alert-states-section.tsx";
import { DEFAULT_MONITORING_WINDOW, MONITORING_WINDOW_PARAM, MONITORING_WINDOWS, type MonitoringWindow } from "./log-series.ts";
import { LogLinesSection } from "./log-lines-section.tsx";
import { LogSeriesSection } from "./log-series-section.tsx";

export interface MonitoringTabProps {
  /** The project's full name (`owner/name`), as its page's address carries it. */
  readonly fullName: string;
  readonly window: MonitoringWindow;
  readonly copy: AppMessages["monitoring"];
  readonly locale: string;
  readonly timeZone: string;
}

/** The series route of a project for a window. */
export function getLogSeriesUrl(fullName: string, window: MonitoringWindow): string {
  return `/api/projects/${fullName}/monitoring/series?${MONITORING_WINDOW_PARAM}=${window}`;
}

/** The alerts route of a project: the rules do not depend on the window. */
export function getAlertStatesUrl(fullName: string): string {
  return `/api/projects/${fullName}/monitoring/alerts`;
}

/** The lines route of a project for a window. */
export function getLogLinesUrl(fullName: string, window: MonitoringWindow): string {
  return `/api/projects/${fullName}/monitoring/lines?${MONITORING_WINDOW_PARAM}=${window}`;
}

export function MonitoringTab({ fullName, window, copy, locale, timeZone }: MonitoringTabProps) {
  return (
    <div className="grid min-w-0 gap-4">
      <SectionCard id="monitoring-alerts" title={copy.alerts.title} description={copy.alerts.hint}>
        <AlertStatesSection url={getAlertStatesUrl(fullName)} copy={copy} locale={locale} timeZone={timeZone} />
      </SectionCard>
      <SectionCard
        id="monitoring-logs"
        title={copy.title}
        description={copy.hint}
        actionPlacement="wrap"
        action={
          <QuerySegmentedNav
            label={copy.windowsLabel}
            param={MONITORING_WINDOW_PARAM}
            defaultId={DEFAULT_MONITORING_WINDOW}
            active={window}
            items={MONITORING_WINDOWS.map((id) => ({ id, label: copy.windows[id] }))}
          />
        }
      >
        <LogSeriesSection url={getLogSeriesUrl(fullName, window)} copy={copy} locale={locale} timeZone={timeZone} />
      </SectionCard>
      <SectionCard id="monitoring-lines" title={copy.lines.title} description={copy.lines.hint}>
        <LogLinesSection url={getLogLinesUrl(fullName, window)} copy={copy} locale={locale} timeZone={timeZone} />
      </SectionCard>
    </div>
  );
}
