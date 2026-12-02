# Research: monitoring-recent-log-lines

Master a8cfbda (MON-1 merged, PR #248), 2026-12-02.

## How it works today
- The Monitoring tab (`src/monitoring/monitoring-tab.tsx`) is one `SectionCard` with the window switch
  (`QuerySegmentedNav`, `?window=24h|7d`) and the chart's client part `log-series-section.tsx`, which reads
  `/api/projects/<owner>/<name>/monitoring/series?window=` once on screen and again every 60 s while the page is visible
  (`useVisibleInterval` + `useClientRead`, keeping the last answer during a new read).
- The route's logic lives outside Next in `src/monitoring/log-series-route.ts` (`answerLogSeries`): 401 without a
  session before any read, 404 for an unwatched project or without Grafana, `logs_not_configured` without
  `GRAFANA_LOGS_DATASOURCE_UID`, `no_folder` when the stored health read has no `origin.folderUid` (the Loki
  `service_namespace`), then the query. Failures are codes from `getLogsQueryFailure`
  (`src/adapters/log-errors/read-log-errors.ts`): `refused`, `unavailable`, `query_failed`, `invalid_answer`.
- `getErrorRecordsSelector(namespace)` selects ERROR and FATAL; `getWarnRecordsSelector` (MON-1) WARN and WARNING.
  `getExploreUrl` builds the Explore link of the ERROR selector over 24 hours (health chip on Production).
- Copy: `messages/en.ts` / `pl.ts` → `monitoring`. e2e: `e2e/monitoring.spec.ts` on the fake Grafana of
  `e2e/fake-forge.ts` (`/api/ds/query`, range queries answer `LOG_SERIES[namespace]`), fixtures monitor-busy-app,
  monitor-quiet-app, monitor-blank-app; evidence via `captureEvidence`.

## The real answer of a log-lines query (measured on the owner's Grafana Cloud, 2026-12-02)
`POST /api/ds/query` with `{refId, datasource:{uid}, expr: '<selector>', queryType: "range", maxLines: 2,
direction: "backward"}` and `from: "now-7d", to: "now"` answers per refId one frame, `meta.custom.frameType:
"LabeledTimeValues"`, fields by name: `labels` (object: `service_name`, `service_namespace`, `severity_text` such as
`WARN`, `detected_level`, …), `Time` (epoch ms), `Line` (string), `tsNs`, `labelTypes`, `id`. Values are columns
aligned with `schema.fields`. Newest first with `direction: "backward"`. Grafana's newer data-plane log frames name the
fields `timestamp` and `body` instead; reading the fields by name (either spelling) covers both.

## Risks
- A message can be a long stack trace: the route cuts it (bounded answer) and the row shows one line until opened.
- Two sections refresh on their own 60 s intervals; both start on mount, so they read together in practice.

## Reuse
- `FoldRow` (theme-notion) for an expandable row with a details table; `List` / `ListItem`; `Badge` tones; the
  external Grafana link is a private helper of `health-chip.tsx` → becomes a shared shell component (UI standard rule).
- `useClientRead`, `useVisibleInterval`, `EmptyState`, `SectionCard`.
