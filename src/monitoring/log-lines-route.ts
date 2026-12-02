// What the lines route answers (MON-2), apart from Next: once the shared Monitoring checks pass
// (src/monitoring/monitoring-route.ts), the project's newest ERROR and WARN log lines over the window with their
// Explore link, or a failure code.
import type { LogLinesAnswer } from "./log-lines.ts";
import { answerMonitoringRoute, type MonitoringRouteInput, type MonitoringRouteResult } from "./monitoring-route.ts";
import { getLogLinesExploreUrl, queryLogLines } from "./read-log-lines.ts";

export type LogLinesRouteResult = MonitoringRouteResult<LogLinesAnswer>;

export function answerLogLines(input: MonitoringRouteInput): Promise<LogLinesRouteResult> {
  return answerMonitoringRoute(input, async (target): Promise<LogLinesAnswer> => {
    const read = await queryLogLines(target);
    if (!read.ok) {
      return { kind: "failed", reason: read.kind };
    }
    return {
      kind: "lines",
      window: target.window,
      readAt: target.now.getTime(),
      exploreUrl: getLogLinesExploreUrl(target.source.url, target.datasourceUid, target.namespace, target.window),
      lines: [...read.lines],
    };
  });
}
