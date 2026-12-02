# Implementation review: monitoring-error-chart

Reviewed 2026-12-02 against plan.md, change.md, the roadmap's binding tab spec and the diff of the branch. Mode:
autonomous (decided, not asked).

## Against the plan
- Phase 1 and 2 delivered as planned: read (`src/monitoring/read-log-series.ts`), route
  (`app/api/projects/[owner]/[name]/monitoring/series/route.ts` over `src/monitoring/log-series-route.ts`), tab after
  Production only with Grafana, chart from `@softure-ai/charts` primitives, refresh every 60 s while visible
  (`src/shell/use-visible-interval.ts`), copy in en and pl, compose gives the app the Grafana names.
- Drift: the "Updated" time comes from the server (`readAt` in the answer) instead of the client, so no state is set in
  an effect (lint rule `react-hooks/set-state-in-effect`). Shape documented in `log-series.ts`.
- Drift: the e2e checks the unauthenticated route through the proxy (a redirect to sign in): the proxy turns such a
  request away before the route, whose own 401 the unit tests cover.

## Spec checks
- Tab name/key/place, Grafana read only on this tab (the page never reads it; the route only), severities
  (`error|fatal`, `warn|warning`, case-insensitive), 60 s refresh paused when hidden, token server-side, code-only
  failures, empty state, copy in both dictionaries, charts from the SOFTURE package and tokens, fictional fixtures: met.
- Missing chart part (hour ticks in `LineChart`) filed as SOFTURE/AI#1612; the chart uses the package's primitives.

## Findings
- R-1 (suggestion): the window switch is a server navigation that renders the whole page again. Kept: it is how every
  tab and view switch of the app works, and the URL keeps the window as the spec asks.
- R-2 (suggestion): while a new window loads, the previous window's chart stays visible for one read. Kept: the
  section is marked with the window it shows (`data-window`), the title names it, and the read takes one request.

## Tests
- Unit: query bodies for both windows, gap filling, every failure code, route 401 before any read, 404, no folder,
  logs not configured, the answer shape, hour ticks in the app's zone, chart tones and table rows, tab visibility.
- e2e `e2e/monitoring.spec.ts`: both windows with totals and 24/168 table rows, window in the address and after a
  reload, a refresh after 60 s on the page's clock, layout at 1280/390 without sideways scroll, empty and no-folder
  states, the route without a session.

## Decisions (auto)
- R-1, R-2 → keep. No open finding.
