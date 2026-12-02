# Research: monitoring-error-chart (MON-1)

## How it works today
- Grafana is read only by the scan (worker): `src/adapters/observability/observability-adapter.ts` (`getGrafanaSource`:
  `GRAFANA_URL` + `GRAFANA_TOKEN`), health rules by folder (`grafana-rules.ts`), and the GH-4 log count
  `src/adapters/log-errors/read-log-errors.ts` (`POST /api/ds/query`, instant `sum(count_over_time(<selector> [24h]))`,
  selector `getErrorRecordsSelector(namespace)`, failure codes `refused | unavailable | query_failed | invalid_answer`
  mapped from `requestJson`'s errors).
- The namespace of a project's logs is the folder uid its health read resolved (`createGrafanaAdapters`). That folder is
  stored with the health read: `ProjectHealth.origin.folderUid` (`project-health.ts`), read on the page by
  `loadProjectHealth` → `getHealthView`.
- **The app container has no Grafana variables:** `docker/prod/docker-compose.yml` gives `GRAFANA_URL`, `GRAFANA_TOKEN`
  and `GRAFANA_LOGS_DATASOURCE_UID` to the worker only ("Only the worker scans, so the app gets neither"). The
  Monitoring tab reads Grafana from the app, so the app service needs the three names too; `deploy.yml` already renders
  them into `.env.prod` (secret-names), so only compose changes.
- Project tabs: `src/project-page/project-tabs.ts` (`PROJECT_TAB_KEYS`, `buildProjectTabs`, `pickTab`), icons and panels
  in `app/(app)/projects/[owner]/[name]/page.tsx`. Unit tests in `tests/project-page/project-tabs.test.ts`.
- Client reads: `src/shell/use-client-read.ts` (`useClientRead(url, schema, version)`: a new `version` re-reads and keeps
  the last answer until the new one comes). Routes: `app/api/workflows/route.ts` (`getCurrentUser`, 401 JSON).
  Every signed-in user sees every watched project, so authorisation = a session + a watched repository (else 404).
- Query switch: `QuerySegmentedNav` (`@softure-ai/ui/next`) keeps a view in a query parameter with `active` from the
  server.
- e2e: the fake Grafana is in `e2e/fake-forge.ts` under `/grafana` (`/api/ds/query` answers `createLogCountAnswer` by
  `service_namespace`), helpers in `tests/support/grafana-fixture.ts`; health fixtures upsilon/phi/chi/psi
  (`upsilon-alerts` folder, 12 errors).

## The live answer (owner's Grafana, read-only check 2026-12-02)
- Loki streams carry no `level` label: labels are `deployment_environment(_name)`, `job`, `server`,
  `service_instance_id`, `service_name`, `service_namespace`, `source`. `severity_text` is structured metadata with mixed
  case (`ERROR`, `Error`, `WARN`, `Warning`). So `sum by (level)` from the roadmap returns one series without a level.
- A range query (`queryType: "range"`, `step: "1h"`, `intervalMs: 3600000`) answers per refId one frame:
  `data.values[0]` = hour-aligned epoch ms, `data.values[1]` = counts; hours with no record are **absent** (6 of 24
  points for errors). So buckets must be filled with 0.

## SOFTURE modules
- `@softure-ai/charts` 0.5.1 (not yet a dependency): `LineChart` plus primitives (`ChartPlot`, `ValueAxis`, `TimeAxis`,
  `numberAxisTicks`, `SeriesLine` with `tone`, `Legend`, `ChartCursor`, `ChartDataTable`), styles on `--sft-chart-*`
  tokens of `@softure-ai/ui`. `LineChart`'s time axis has only calendar ticks (days, months, years): a 24-hour window
  gets at most one label. Hour ticks are a gap of the package (filed in SOFTURE/AI); the chart is composed from the
  package's own primitives meanwhile, which the README offers for "charts of your own".
- Built-in chart copy is English only; Polish goes through the `messages` override.

## Risks
- Adding a tab changes tab lists other e2e specs assert (`data-tab` counts): the Monitoring tab appears on every
  project once Grafana is configured (e2e configures it), so specs asserting an exact list need checking.
- PL-1/PL-2 edit `messages/*.ts` and `e2e/fake-forge.ts` in parallel: merge conflicts at the end.

## Decisions (auto)
- Two queries in one request (refIds `error`, `warn`), each `sum(count_over_time(<selector> [1h]))`, instead of
  `sum by (level)`: the label does not exist (measured above). Still one range query request per refresh.
- Namespace = the stored health read's `origin.folderUid`; without it the tab shows an empty state pointing at Settings.
- Tab shown when `getGrafanaSource(process.env)` is not null (the spec); without `GRAFANA_LOGS_DATASOURCE_UID` the chart
  section says logs are not configured.
