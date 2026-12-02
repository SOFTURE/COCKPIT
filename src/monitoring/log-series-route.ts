// What the series route answers (MON-1), apart from Next: a signed-in user only (401 before anything is read), a watched
// project only (404), Grafana configured (404 otherwise: the tab does not exist), then the project's hourly counts from
// the folder its last health read resolved, or why there are none. Grafana is asked only here, so only while the
// Monitoring tab is on screen.
import type { GrafanaSource } from "../adapters/observability/grafana-rules.ts";
import type { HealthView } from "../adapters/observability/health-view.ts";
import type { LogSeriesAnswer, MonitoringWindow } from "./log-series.ts";
import { queryLogSeries } from "./read-log-series.ts";

export type LogSeriesRouteResult =
  | { readonly status: 200; readonly body: LogSeriesAnswer }
  | { readonly status: 401 | 404; readonly body: { readonly error: string } };

export interface LogSeriesRouteInput {
  readonly isSignedIn: () => Promise<boolean>;
  /** The watched project's key for the address's owner and name, or null when it is not watched. */
  readonly findProjectKey: () => Promise<string | null>;
  readonly loadHealth: (key: string) => Promise<HealthView>;
  readonly grafana: GrafanaSource | null;
  readonly datasourceUid: string | null;
  readonly window: MonitoringWindow;
  readonly now: Date;
}

/** The Grafana folder uid the project's logs carry as `service_namespace`: the one its last health read resolved. */
export function getLogsNamespace(health: HealthView): string | null {
  return health.kind === "healthy" || health.kind === "unhealthy" ? (health.origin?.folderUid ?? null) : null;
}

export async function answerLogSeries(input: LogSeriesRouteInput): Promise<LogSeriesRouteResult> {
  if (!(await input.isSignedIn())) {
    return { status: 401, body: { error: "auth.unauthorized" } };
  }
  const key = await input.findProjectKey();
  if (key === null || input.grafana === null) {
    return { status: 404, body: { error: "monitoring.not_found" } };
  }
  if (input.datasourceUid === null) {
    return { status: 200, body: { kind: "logs_not_configured" } };
  }
  const namespace = getLogsNamespace(await input.loadHealth(key));
  if (namespace === null) {
    return { status: 200, body: { kind: "no_folder" } };
  }
  const read = await queryLogSeries({ source: input.grafana, datasourceUid: input.datasourceUid, namespace, window: input.window, now: input.now });
  return { status: 200, body: read.ok ? { kind: "series", window: input.window, readAt: input.now.getTime(), points: [...read.points] } : { kind: "failed", reason: read.kind } };
}
