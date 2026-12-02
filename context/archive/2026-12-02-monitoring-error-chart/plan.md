# Plan: monitoring-error-chart (MON-1)

## Approach
A server read (`src/monitoring/read-log-series.ts`) asks Grafana once per refresh for two hourly series (ERROR, WARN)
over 24 hours or 7 days and fills the missing hours with 0. A route
(`app/api/projects/[owner]/[name]/monitoring/series/route.ts`) answers it to a signed-in user for a watched project,
taking the namespace from the stored health read. The Monitoring tab (after Production, only with Grafana configured)
renders a window switch kept in `?window=` and a client part that reads the route with `useClientRead`, bumping its
version every 60 s while the page is visible and once when it becomes visible again. The chart is composed from
`@softure-ai/charts` primitives with hour ticks; ERROR in the danger tone, WARN in the warning tone.

## Key decisions
- Two refIds in one `/api/ds/query` request (no `level` label exists; research).
- The route answers a discriminated union: `series` (points), `failed` (code only), `no_folder`, `logs_not_configured`;
  the browser never sees the URL, token or Grafana's answer.
- The app service gets `GRAFANA_URL`, `GRAFANA_TOKEN`, `GRAFANA_LOGS_DATASOURCE_UID` in compose (deploy already renders
  them).
- Grafana is read only by the route, i.e. only while the tab is shown; the page itself never asks Grafana.

## Phase 1: Read, route, tab, chart (TDD for the pure parts)
- `src/monitoring/log-series.ts`: windows (`24h` = 24 hours, `7d` = 168 hours), `parseMonitoringWindow`, the answer schema.
- `src/monitoring/read-log-series.ts`: `getLogSeriesQueryBody(uid, namespace, window, now)`, `toHourlyPoints(frames,
  end, hours)`, `queryLogSeries(...)` with the GH-4 failure mapping.
- `src/monitoring/log-series-route.ts`: `answerLogSeries({ isSignedIn, repository, health, grafana, datasourceUid,
  window, now })` → `{ status, body }`; the route file stays thin.
- `src/project-page/project-tabs.ts`: key `monitoring` after `production`, `hasMonitoring` input.
- `src/monitoring/monitoring-tab.tsx` (client), `src/monitoring/log-series-chart.tsx`, `src/monitoring/hour-ticks.ts`.
- Page wiring, icon, messages en + pl, `app/globals.css` imports the charts stylesheet, compose variables.
- Unit tests in `tests/monitoring/*` and `tests/project-page/project-tabs.test.ts`.
- Done when: gates green; unit tests cover both query bodies, gap filling, every failure code, the tab shown only with
  Grafana, the route's 401/404/400.

## Phase 2: e2e and evidence
- Fake Grafana answers range queries per namespace and refId (`createLogSeriesAnswer` in the grafana fixture).
- `e2e/monitoring.spec.ts`: upsilon's tab charts both series in both windows (legend, the data table's rows, the switch
  in the address), a project with a folder but no records shows the empty state, the refresh re-reads the route
  (a route call counted after the clock advances 60 s with Playwright's clock), layout at 1280 and 390 without sideways
  scroll; specs asserting tab lists updated.
- Screenshots 1280/390 light/dark to the evidence store.
- Done when: full e2e green on a fresh build; evidence saved.

## Progress
### Phase 1: Read, route, tab, chart
- [x] 1.1 Read and buckets with unit tests (`tests/monitoring/read-log-series.test.ts`, 18 tests) — b5e1347
- [x] 1.2 Route answer with unit tests (`tests/monitoring/log-series-route.test.ts`) — b5e1347
- [x] 1.3 Tab, chart, page, copy, compose; chart gap filed as SOFTURE/AI#1612 — b5e1347
- [x] 1.4 Gates green: typecheck, lint, test (189 files, 1405 tests) — b5e1347
### Phase 2: e2e and evidence
- [x] 2.1 Fake Grafana range answers and `e2e/monitoring.spec.ts` (5 tests) — this branch
- [x] 2.2 Build and full e2e green on a fresh database (152/152, 3 workers) — this branch
- [x] 2.3 Evidence 1280/390 light/dark saved: `/mnt/project-files/cockpit/evidence/monitoring-error-chart/` (01-chart-24h, 02-chart-7d, 03-empty, 12 files, inspected)
- [x] 2.4 Pull request CI green (gates, e2e, deploy-dry-run, cli-package, context-doctor), checked on the final head before the merge
