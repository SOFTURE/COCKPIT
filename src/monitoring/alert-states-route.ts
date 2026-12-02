// What the alerts route answers (MON-3), apart from Next: once the shared Monitoring checks pass without the logs data
// source (src/monitoring/monitoring-route.ts), every alert rule of the project's folder with its state, since when and
// history, and the folder's alert list; or a failure code.
import type { AlertStatesAnswer } from "./alert-states.ts";
import { answerMonitoringFolderRoute, type MonitoringAccessInput, type MonitoringFolderRouteResult } from "./monitoring-route.ts";
import { readAlertStates } from "./read-alert-states.ts";

export type AlertStatesRouteResult = MonitoringFolderRouteResult<AlertStatesAnswer>;

export function answerAlertStates(input: MonitoringAccessInput): Promise<AlertStatesRouteResult> {
  return answerMonitoringFolderRoute(input, async (target): Promise<AlertStatesAnswer> => {
    const read = await readAlertStates(target);
    if (!read.ok) {
      return { kind: "failed", reason: read.kind };
    }
    return { kind: "rules", readAt: target.now.getTime(), alertsUrl: target.alertsUrl, rules: [...read.rules] };
  });
}
