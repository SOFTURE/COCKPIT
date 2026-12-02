---
change_id: monitoring-error-chart
title: "A chart of error and warning log records per hour"
status: backlog
roadmap_item: MON-1
branch: null
created: 2026-12-02
updated: 2026-12-02
---

## Intent
a project's Monitoring tab charts its ERROR and WARN log records per hour (two series) over the last 24 hours or 7 days (a switch, kept in the address), from one range query on `/api/ds/query` (`sum by (level) (count_over_time(<selector> [1h]))`, step 1 h), refreshed every minute while the tab is open.

## Context
> ### MON-1: A chart of error and warning log records per hour
> - **Change ID:** `monitoring-error-chart`
> - **Status:** ready
> - **Outcome:** a project's Monitoring tab charts its ERROR and WARN log records per hour (two series) over the last
>   24 hours or 7 days (a switch, kept in the address), from one range query on `/api/ds/query`
>   (`sum by (level) (count_over_time(<selector> [1h]))`, step 1 h), refreshed every minute while the tab is open.
> - **Prerequisites:** —
> - **Touches (estimate):** `src/project-page/project-tabs.ts`, `app/(app)/projects/[owner]/[name]/page.tsx`,
>   `src/monitoring/read-log-series.ts` (new), `src/monitoring/monitoring-tab.tsx` (new),
>   `src/monitoring/log-series-chart.tsx` (new), `app/api/projects/[owner]/[name]/monitoring/series/route.ts` (new),
>   `messages/en.ts`, `messages/pl.ts`, `tests/monitoring/*`, `e2e/monitoring.spec.ts`.
> - **Size:** M
> - **Tests:** unit: the query body for both windows, frames to hourly buckets (gaps filled with 0), every failure code,
>   the tab shown only with Grafana configured, the route refuses without a session and authorisation. e2e: the tab on a
>   fake Grafana with both windows and the empty state.
> - **Input:** context/backlog/roadmap-monitoring/monitoring-error-chart/change.md

Findings gathered while shaping the roadmap monitoring:
- The tab spec ("The tab (binding for every item)") and the existing parts are in
  `context/foundation/roadmaps/roadmap-monitoring.md` `## Order`: logs adapter `src/adapters/log-errors/read-log-errors.ts`
  (`/api/ds/query`, `GRAFANA_TOKEN`, `GRAFANA_LOGS_DATASOURCE_UID`, selector, Explore link, code-only failures), rules read
  `src/adapters/observability/grafana-rules.ts`, project tabs `src/project-page/project-tabs.ts`.

## Constraints
- Owns (estimate): `src/project-page/project-tabs.ts`, `app/(app)/projects/[owner]/[name]/page.tsx`, `src/monitoring/read-log-series.ts` (new), `src/monitoring/monitoring-tab.tsx` (new), `src/monitoring/log-series-chart.tsx` (new), `app/api/projects/[owner]/[name]/monitoring/series/route.ts` (new), `messages/en.ts`, `messages/pl.ts`, `tests/monitoring/*`, `e2e/monitoring.spec.ts`.
- The tab spec in `context/foundation/roadmaps/roadmap-monitoring.md` `## Order` binds this change.
- Read-only toward Grafana and the watched repositories; the Grafana token never reaches the browser or a log (NFR-6).
- Every CI job green before the merge; no release, tag, publish or deploy without the owner's word.
