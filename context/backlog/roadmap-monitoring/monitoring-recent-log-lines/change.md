---
change_id: monitoring-recent-log-lines
title: "The last error and warning log lines"
status: backlog
roadmap_item: MON-2
branch: null
created: 2026-12-02
updated: 2026-12-02
---

## Intent
below the chart, the last ~50 ERROR and WARN log lines of the project (newest first): time in the owner's time zone, level, service (`service_name`), message (one line, expandable), and a link to Grafana Explore on the same selector and window; refreshed with the chart.

## Context
> ### MON-2: The last error and warning log lines
> - **Change ID:** `monitoring-recent-log-lines`
> - **Status:** ready
> - **Outcome:** below the chart, the last ~50 ERROR and WARN log lines of the project (newest first): time in the
>   owner's time zone, level, service (`service_name`), message (one line, expandable), and a link to Grafana Explore on
>   the same selector and window; refreshed with the chart.
> - **Prerequisites:** MON-1
> - **Touches (estimate):** `src/monitoring/read-log-lines.ts` (new), `src/monitoring/log-lines-list.tsx` (new),
>   `src/monitoring/monitoring-tab.tsx`, `app/api/projects/[owner]/[name]/monitoring/lines/route.ts` (new),
>   `messages/en.ts`, `messages/pl.ts`, `tests/monitoring/*`, `e2e/monitoring.spec.ts`.
> - **Size:** S
> - **Tests:** unit: the query body (`queryType: range`, limit 50, direction backward), frames to lines, a long message
>   cut, every failure code, the Explore link. e2e: the list on a fake Grafana and its empty state.
> - **Input:** context/backlog/roadmap-monitoring/monitoring-recent-log-lines/change.md

Findings gathered while shaping the roadmap monitoring:
- The tab spec ("The tab (binding for every item)") and the existing parts are in
  `context/foundation/roadmaps/roadmap-monitoring.md` `## Order`: logs adapter `src/adapters/log-errors/read-log-errors.ts`
  (`/api/ds/query`, `GRAFANA_TOKEN`, `GRAFANA_LOGS_DATASOURCE_UID`, selector, Explore link, code-only failures), rules read
  `src/adapters/observability/grafana-rules.ts`, project tabs `src/project-page/project-tabs.ts`.

## Constraints
- Owns (estimate): `src/monitoring/read-log-lines.ts` (new), `src/monitoring/log-lines-list.tsx` (new), `src/monitoring/monitoring-tab.tsx`, `app/api/projects/[owner]/[name]/monitoring/lines/route.ts` (new), `messages/en.ts`, `messages/pl.ts`, `tests/monitoring/*`, `e2e/monitoring.spec.ts`.
- The tab spec in `context/foundation/roadmaps/roadmap-monitoring.md` `## Order` binds this change.
- Read-only toward Grafana and the watched repositories; the Grafana token never reaches the browser or a log (NFR-6).
- Every CI job green before the merge; no release, tag, publish or deploy without the owner's word.
