---
change_id: monitoring-error-chart
title: "A chart of error and warning log records per hour"
status: archived
roadmap_item: MON-1
branch: claude/project-thread-33l80r
created: 2026-12-02
updated: 2026-12-02
archived_at: 2026-12-02
---

## Intent
A project's page has a Monitoring tab (right after Production, only when Grafana is configured) that charts the
project's ERROR and WARN log records per hour, two series, over the last 24 hours or 7 days (a switch kept in the
address), read live from Grafana through one authorised route and refreshed every minute while the page is visible.
A failure shows a code-only state, an empty window says nothing was logged.

## Context
> ### MON-1: A chart of error and warning log records per hour
> - **Change ID:** `monitoring-error-chart`
> - **Outcome:** a project's Monitoring tab charts its ERROR and WARN log records per hour (two series) over the last
>   24 hours or 7 days (a switch, kept in the address), from one range query on `/api/ds/query`
>   (`sum by (level) (count_over_time(<selector> [1h]))`, step 1 h), refreshed every minute while the tab is open.
> - **Tests:** unit: the query body for both windows, frames to hourly buckets (gaps filled with 0), every failure code,
>   the tab shown only with Grafana configured, the route refuses without a session and authorisation. e2e: the tab on a
>   fake Grafana with both windows and the empty state.

The binding tab spec is `context/foundation/roadmaps/roadmap-monitoring.md` → `## Order` → "The tab (binding for every
item)". The owner started the roadmap monitoring in COCKPIT's project chat on 2026-12-02 (translated: "you got a new roadmap,
it is on master, build it meanwhile"); the coordinator dispatched MON-1 only. Taken from the backlog
(`backlog-input.md`).

## Constraints
- Owns: `src/project-page/project-tabs.ts`, `app/(app)/projects/[owner]/[name]/page.tsx`, `src/monitoring/*` (new),
  `app/api/projects/[owner]/[name]/monitoring/series/route.ts` (new), `messages/en.ts`, `messages/pl.ts`,
  `tests/monitoring/*`, `e2e/monitoring.spec.ts`, the fake Grafana in `e2e/fake-forge.ts`, the app service's Grafana
  variables in `docker/prod/docker-compose.yml`.
- Runs beside PL-1/PL-2 (plan board), which also touch `messages/*.ts` and `e2e/fake-forge.ts`: merge master in before
  the merge.
- Read-only toward Grafana and the watched repositories; the Grafana token never reaches the browser or a log (NFR-6).
- Every CI job green before the merge; no release, tag, publish or deploy without the owner's word.

## Notes
- Placement: item MON-1 of the queued roadmap monitoring, started by the owner while plan-board is the main roadmap.
- Archived 2026-12-02: the Monitoring tab charts ERROR and WARN log records per hour over 24 hours or 7 days, live from Grafana, refreshed every minute while open.
