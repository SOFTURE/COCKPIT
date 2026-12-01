// The logs adapter as the scan runs it (GH-4): with `GRAFANA_LOGS_DATASOURCE_UID` set beside `GRAFANA_URL` and
// `GRAFANA_TOKEN`, it counts each project's ERROR and FATAL log records of the last 24 hours. The project's logs carry
// its Grafana folder uid as `service_namespace`, so only a project whose health read resolved a folder in the same scan
// is queried; any other project, or an unset variable, reads nothing. The count is shown, never a health signal.
import type { FetchFunction } from "@softure-ai/core";
import type { AdapterContext, AdapterRead, ProjectAdapter } from "../contract.ts";
import type { GrafanaSource } from "../observability/grafana-rules.ts";
import { createObservabilityAdapter, getGrafanaSource, stopAfterUnreachable } from "../observability/observability-adapter.ts";
import { LOG_ERRORS_WINDOW_HOURS, LOGS_ADAPTER_ID, type LogErrors, type LogErrorsUnknownReason } from "./log-errors.ts";
import { getExploreUrl, queryLogErrors, type LogErrorsQueryFailure } from "./read-log-errors.ts";

export interface LogsSource {
  readonly grafana: GrafanaSource;
  readonly datasourceUid: string;
}

const UNKNOWN_REASONS: Readonly<Record<LogErrorsQueryFailure, LogErrorsUnknownReason>> = {
  refused: "logs_refused",
  unavailable: "logs_unavailable",
  query_failed: "logs_query_failed",
  invalid_answer: "logs_invalid_answer",
};

/** The Loki data source to count in, beside the Grafana the health read uses; null when either is not configured. */
export function getLogsDatasourceUid(env: Readonly<Record<string, string | undefined>>): string | null {
  const uid = env.GRAFANA_LOGS_DATASOURCE_UID?.trim() ?? "";
  return uid === "" ? null : uid;
}

function getProjectKey({ project }: AdapterContext): string {
  return `${project.owner}/${project.name}`.toLowerCase();
}

/** One project's count; `namespace` is the folder uid the health read resolved in this scan, or null. */
export async function readLogErrors(
  context: AdapterContext & { readonly logs: LogsSource | null; readonly namespace: string | null },
): Promise<AdapterRead<LogErrors>> {
  if (context.logs === null || context.namespace === null) {
    return { status: "absent" };
  }
  const { grafana, datasourceUid } = context.logs;
  const read = await queryLogErrors(grafana, datasourceUid, context.namespace);
  if (!read.ok) {
    return { status: "unknown", reason: UNKNOWN_REASONS[read.kind] };
  }
  return {
    status: "value",
    value: { count: read.count, windowHours: LOG_ERRORS_WINDOW_HOURS, exploreUrl: getExploreUrl(grafana.url, datasourceUid, context.namespace) },
  };
}

/**
 * The two Grafana adapters of one scan run, in the order the scan must run them: health, then the log errors of the
 * folder the health read resolved. They share one fetch, so an unreachable Grafana is asked once per run (NFR-2).
 */
export function createGrafanaAdapters(env: Readonly<Record<string, string | undefined>>, fetch?: FetchFunction): readonly ProjectAdapter[] {
  const configured = getGrafanaSource(env, fetch);
  const grafana = configured === null ? null : { ...configured, fetch: stopAfterUnreachable(configured.fetch ?? globalThis.fetch) };
  const datasourceUid = getLogsDatasourceUid(env);
  const logs = grafana === null || datasourceUid === null ? null : { grafana, datasourceUid };
  const health = createObservabilityAdapter(grafana);
  const folders = new Map<string, string>();
  return [
    {
      id: health.id,
      read: async (context) => {
        const read = await health.read(context);
        const folderUid = read.status === "value" ? read.value.origin?.folderUid : undefined;
        if (folderUid === undefined) {
          folders.delete(getProjectKey(context));
        } else {
          folders.set(getProjectKey(context), folderUid);
        }
        return read;
      },
    },
    {
      id: LOGS_ADAPTER_ID,
      read: (context) => readLogErrors({ ...context, logs, namespace: folders.get(getProjectKey(context)) ?? null }),
    },
  ];
}
