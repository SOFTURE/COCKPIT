// What every Monitoring route checks before it asks Grafana (MON-1, MON-2), apart from Next: a signed-in user only (401
// before anything is read), a watched project only (404), Grafana configured (404 otherwise: the tab does not exist),
// a logs data source (`logs_not_configured`), then the folder the project's last health read resolved (`no_folder`
// without one). Grafana is asked only by a route, so only while the Monitoring tab is on screen.
import type { GrafanaSource } from "../adapters/observability/grafana-rules.ts";
import type { HealthView } from "../adapters/observability/health-view.ts";
import type { MonitoringWindow } from "./log-series.ts";

export type MonitoringRouteResult<Body> =
  | { readonly status: 200; readonly body: Body | { readonly kind: "no_folder" } | { readonly kind: "logs_not_configured" } }
  | { readonly status: 401 | 404; readonly body: { readonly error: string } };

export interface MonitoringRouteInput {
  readonly isSignedIn: () => Promise<boolean>;
  /** The watched project's key for the address's owner and name, or null when it is not watched. */
  readonly findProjectKey: () => Promise<string | null>;
  readonly loadHealth: (key: string) => Promise<HealthView>;
  readonly grafana: GrafanaSource | null;
  readonly datasourceUid: string | null;
  readonly window: MonitoringWindow;
  readonly now: Date;
}

/** What a route reads once every check passed. */
export interface MonitoringLogsTarget {
  readonly source: GrafanaSource;
  readonly datasourceUid: string;
  readonly namespace: string;
  readonly window: MonitoringWindow;
  readonly now: Date;
}

/** The Grafana folder uid the project's logs carry as `service_namespace`: the one its last health read resolved. */
export function getLogsNamespace(health: HealthView): string | null {
  return health.kind === "healthy" || health.kind === "unhealthy" ? (health.origin?.folderUid ?? null) : null;
}

/** Runs the checks, then `read` on the project's logs; `read` is never called when a check fails. */
export async function answerMonitoringRoute<Body>(input: MonitoringRouteInput, read: (target: MonitoringLogsTarget) => Promise<Body>): Promise<MonitoringRouteResult<Body>> {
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
  const body = await read({ source: input.grafana, datasourceUid: input.datasourceUid, namespace, window: input.window, now: input.now });
  return { status: 200, body };
}
