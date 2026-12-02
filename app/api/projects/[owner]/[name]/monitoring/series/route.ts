// A project's ERROR and WARN log records per hour for its Monitoring tab (MON-1), read from Grafana by the server on
// every call (the tab calls it every minute while it is on screen). The token never reaches the browser; failures are
// codes only (NFR-6). Signed-in users only, watched projects only (src/monitoring/log-series-route.ts).
import { getCurrentUser } from "@softure-ai/auth/next";
import { getLogsDatasourceUid } from "../../../../../../../src/adapters/log-errors/logs-adapter.ts";
import { loadProjectHealth } from "../../../../../../../src/adapters/observability/load-health.ts";
import { getGrafanaSource } from "../../../../../../../src/adapters/observability/observability-adapter.ts";
import { parseRepositoryName } from "../../../../../../../src/forge/repository-name.ts";
import { parseMonitoringWindow, MONITORING_WINDOW_PARAM } from "../../../../../../../src/monitoring/log-series.ts";
import { answerLogSeries } from "../../../../../../../src/monitoring/log-series-route.ts";
import { loadWatchedRepositories } from "../../../../../../../src/projects/load-repositories.ts";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { readonly params: Promise<{ owner: string; name: string }> }): Promise<Response> {
  const result = await answerLogSeries({
    isSignedIn: async () => (await getCurrentUser()) !== null,
    findProjectKey: async () => {
      const { owner, name } = await params;
      const parsed = parseRepositoryName(`${decodeURIComponent(owner)}/${decodeURIComponent(name)}`);
      if (!parsed.ok) {
        return null;
      }
      const repository = (await loadWatchedRepositories()).find((candidate) => candidate.key === parsed.value.key);
      return repository?.key ?? null;
    },
    loadHealth: loadProjectHealth,
    grafana: getGrafanaSource(process.env),
    datasourceUid: getLogsDatasourceUid(process.env),
    window: parseMonitoringWindow(new URL(request.url).searchParams.get(MONITORING_WINDOW_PARAM)),
    now: new Date(),
  });
  return Response.json(result.body, { status: result.status, headers: { "cache-control": "no-store" } });
}
