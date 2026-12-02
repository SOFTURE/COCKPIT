// What every Monitoring route checks before it asks Grafana (MON-1..MON-3), apart from Next: a signed-in user only (401
// before anything is read), a watched project only (404), Grafana configured (404 otherwise: the tab does not exist),
// then the folder the project's last health read resolved (`no_folder` without one). The logs routes also need a logs
// data source (`logs_not_configured`, checked before the folder); the alerts route does not. Grafana is asked only by a
// route, so only while the Monitoring tab is on screen.
import type { GrafanaSource } from "../adapters/observability/grafana-rules.ts";
import type { HealthView } from "../adapters/observability/health-view.ts";
import type { MonitoringWindow } from "./log-series.ts";

type Refusal = { readonly status: 401 | 404; readonly body: { readonly error: string } };

export type MonitoringRouteResult<Body> =
  | { readonly status: 200; readonly body: Body | { readonly kind: "no_folder" } | { readonly kind: "logs_not_configured" } }
  | Refusal;

export type MonitoringFolderRouteResult<Body> = { readonly status: 200; readonly body: Body | { readonly kind: "no_folder" } } | Refusal;

/** What every Monitoring route takes. */
export interface MonitoringAccessInput {
  readonly isSignedIn: () => Promise<boolean>;
  /** The watched project's key for the address's owner and name, or null when it is not watched. */
  readonly findProjectKey: () => Promise<string | null>;
  readonly loadHealth: (key: string) => Promise<HealthView>;
  readonly grafana: GrafanaSource | null;
  readonly now: Date;
}

/** What a logs route takes on top: the Loki data source and the window. */
export interface MonitoringRouteInput extends MonitoringAccessInput {
  readonly datasourceUid: string | null;
  readonly window: MonitoringWindow;
}

/** What a logs route reads once every check passed. */
export interface MonitoringLogsTarget {
  readonly source: GrafanaSource;
  readonly datasourceUid: string;
  readonly namespace: string;
  readonly window: MonitoringWindow;
  readonly now: Date;
}

/** What the alerts route reads once every check passed: the folder and its alert list in Grafana. */
export interface MonitoringFolderTarget {
  readonly source: GrafanaSource;
  readonly folderUid: string;
  readonly alertsUrl: string;
  readonly now: Date;
}

/** The Grafana folder uid the project's logs carry as `service_namespace`: the one its last health read resolved. */
export function getLogsNamespace(health: HealthView): string | null {
  return getHealthFolder(health)?.folderUid ?? null;
}

/** The folder the project's last health read resolved, with its alert list, or null without one. */
export function getHealthFolder(health: HealthView): { readonly folderUid: string; readonly alertsUrl: string } | null {
  if (health.kind !== "healthy" && health.kind !== "unhealthy") {
    return null;
  }
  const folderUid = health.origin?.folderUid;
  return health.origin === undefined || folderUid === undefined ? null : { folderUid, alertsUrl: health.origin.alertsUrl };
}

type Access = { readonly ok: true; readonly key: string; readonly source: GrafanaSource } | { readonly ok: false; readonly result: Refusal };

/** The session, the watched project and Grafana, in that order; nothing after a failed check is read. */
async function checkAccess(input: MonitoringAccessInput): Promise<Access> {
  if (!(await input.isSignedIn())) {
    return { ok: false, result: { status: 401, body: { error: "auth.unauthorized" } } };
  }
  const key = await input.findProjectKey();
  if (key === null || input.grafana === null) {
    return { ok: false, result: { status: 404, body: { error: "monitoring.not_found" } } };
  }
  return { ok: true, key, source: input.grafana };
}

/** Runs the checks, then `read` on the project's logs; `read` is never called when a check fails. */
export async function answerMonitoringRoute<Body>(input: MonitoringRouteInput, read: (target: MonitoringLogsTarget) => Promise<Body>): Promise<MonitoringRouteResult<Body>> {
  const access = await checkAccess(input);
  if (!access.ok) {
    return access.result;
  }
  if (input.datasourceUid === null) {
    return { status: 200, body: { kind: "logs_not_configured" } };
  }
  const namespace = getLogsNamespace(await input.loadHealth(access.key));
  if (namespace === null) {
    return { status: 200, body: { kind: "no_folder" } };
  }
  const body = await read({ source: access.source, datasourceUid: input.datasourceUid, namespace, window: input.window, now: input.now });
  return { status: 200, body };
}

/** Runs the checks without the logs data source, then `read` on the project's folder. */
export async function answerMonitoringFolderRoute<Body>(
  input: MonitoringAccessInput,
  read: (target: MonitoringFolderTarget) => Promise<Body>,
): Promise<MonitoringFolderRouteResult<Body>> {
  const access = await checkAccess(input);
  if (!access.ok) {
    return access.result;
  }
  const folder = getHealthFolder(await input.loadHealth(access.key));
  if (folder === null) {
    return { status: 200, body: { kind: "no_folder" } };
  }
  const body = await read({ source: access.source, folderUid: folder.folderUid, alertsUrl: folder.alertsUrl, now: input.now });
  return { status: 200, body };
}
