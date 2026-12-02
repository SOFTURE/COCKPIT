// Every alert rule of a project's Grafana folder with its state, since when and history, for its Monitoring tab (MON-3),
// read from Grafana by the server on every call (the tab calls it every minute while it is on screen). The token never
// reaches the browser; failures are codes only (NFR-6). Signed-in users only, watched projects only
// (src/monitoring/monitoring-route.ts).
import { getCurrentUser } from "@softure-ai/auth/next";
import { loadProjectHealth } from "../../../../../../../src/adapters/observability/load-health.ts";
import { getGrafanaSource } from "../../../../../../../src/adapters/observability/observability-adapter.ts";
import { answerAlertStates } from "../../../../../../../src/monitoring/alert-states-route.ts";
import { findWatchedProjectKey } from "../../../../../../../src/monitoring/find-watched-project-key.ts";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { readonly params: Promise<{ owner: string; name: string }> }): Promise<Response> {
  const result = await answerAlertStates({
    isSignedIn: async () => (await getCurrentUser()) !== null,
    findProjectKey: () => findWatchedProjectKey(params),
    loadHealth: loadProjectHealth,
    grafana: getGrafanaSource(process.env),
    now: new Date(),
  });
  return Response.json(result.body, { status: result.status, headers: { "cache-control": "no-store" } });
}
