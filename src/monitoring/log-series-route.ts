// What the series route answers (MON-1), apart from Next: once the shared Monitoring checks pass
// (src/monitoring/monitoring-route.ts), the project's hourly counts, or why there are none.
import type { LogSeriesAnswer } from "./log-series.ts";
import { answerMonitoringRoute, type MonitoringRouteInput, type MonitoringRouteResult } from "./monitoring-route.ts";
import { queryLogSeries } from "./read-log-series.ts";

export { getLogsNamespace } from "./monitoring-route.ts";

export type LogSeriesRouteResult = MonitoringRouteResult<LogSeriesAnswer>;

export type LogSeriesRouteInput = MonitoringRouteInput;

export function answerLogSeries(input: LogSeriesRouteInput): Promise<LogSeriesRouteResult> {
  return answerMonitoringRoute(input, async (target): Promise<LogSeriesAnswer> => {
    const read = await queryLogSeries(target);
    return read.ok ? { kind: "series", window: target.window, readAt: target.now.getTime(), points: [...read.points] } : { kind: "failed", reason: read.kind };
  });
}
