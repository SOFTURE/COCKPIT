---
change_id: monitoring-alert-states
title: "Every alert rule with its state and history"
status: backlog
roadmap_item: MON-3
branch: null
created: 2026-12-02
updated: 2026-12-02
---

## Intent
a section lists every alert rule of the project's Grafana folder (the one health reads) with its state (firing, pending, normal, plus no data and error), since when, and its last state changes (up to 10, from Grafana's state history API), firing first; refreshed with the tab.

## Context
> ### MON-3: Every alert rule with its state and history
> - **Change ID:** `monitoring-alert-states`
> - **Status:** ready
> - **Outcome:** a section lists every alert rule of the project's Grafana folder (the one health reads) with its state
>   (firing, pending, normal, plus no data and error), since when, and its last state changes (up to 10, from Grafana's
>   state history API), firing first; refreshed with the tab.
> - **Prerequisites:** MON-1
> - **Touches (estimate):** `src/monitoring/read-alert-states.ts` (new), `src/monitoring/alert-states-list.tsx` (new),
>   `src/monitoring/monitoring-tab.tsx`, `app/api/projects/[owner]/[name]/monitoring/alerts/route.ts` (new),
>   `src/adapters/observability/grafana-rules.ts` (reuse), `messages/en.ts`, `messages/pl.ts`, `tests/monitoring/*`,
>   `e2e/monitoring.spec.ts`.
> - **Size:** M
> - **Unknowns:** the state history endpoint and its answer on the owner's Grafana version
>   (`/api/v1/rules/history?ruleUID=…`); research confirms it, and the section works without history when it is refused.
> - **Tests:** unit: rules to rows in order, since-when, history to entries, history refused (rows without history),
>   no folder (the empty state that points to Settings), every failure code. e2e: the section on a fake Grafana.
> - **Input:** context/backlog/roadmap-monitoring/monitoring-alert-states/change.md

Findings gathered while shaping the roadmap monitoring:
- The tab spec ("The tab (binding for every item)") and the existing parts are in
  `context/foundation/roadmaps/roadmap-monitoring.md` `## Order`: logs adapter `src/adapters/log-errors/read-log-errors.ts`
  (`/api/ds/query`, `GRAFANA_TOKEN`, `GRAFANA_LOGS_DATASOURCE_UID`, selector, Explore link, code-only failures), rules read
  `src/adapters/observability/grafana-rules.ts`, project tabs `src/project-page/project-tabs.ts`.

## Constraints
- Owns (estimate): `src/monitoring/read-alert-states.ts` (new), `src/monitoring/alert-states-list.tsx` (new), `src/monitoring/monitoring-tab.tsx`, `app/api/projects/[owner]/[name]/monitoring/alerts/route.ts` (new), `src/adapters/observability/grafana-rules.ts` (reuse), `messages/en.ts`, `messages/pl.ts`, `tests/monitoring/*`, `e2e/monitoring.spec.ts`.
- The tab spec in `context/foundation/roadmaps/roadmap-monitoring.md` `## Order` binds this change.
- Read-only toward Grafana and the watched repositories; the Grafana token never reaches the browser or a log (NFR-6).
- Every CI job green before the merge; no release, tag, publish or deploy without the owner's word.
