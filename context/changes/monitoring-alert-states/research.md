# Research: monitoring-alert-states

Master 44c7750 (MON-2 merged, PR #249), 2026-12-02.

## How it works today
- The Monitoring tab (`src/monitoring/monitoring-tab.tsx`) holds two `SectionCard`s: the chart (with the window switch)
  and the log lines. Each section's client part reads its own route once on screen and every 60 s while the page is
  visible (`useVisibleInterval` + `useClientRead`).
- Both routes share `answerMonitoringRoute` (`src/monitoring/monitoring-route.ts`): 401 without a session, 404 for an
  unwatched project or without Grafana, `logs_not_configured` without the Loki data source, `no_folder` when the stored
  health read has no `origin.folderUid`. The alerts section needs no logs data source, so the guard must be split.
- `getGrafanaRuleStates` (`src/adapters/observability/grafana-rules.ts`) reads
  `/api/prometheus/grafana/api/v1/rules?folder_uid=` and keeps only uid, title, folder and `state`; failures are
  `refused`, `unavailable`, `invalid_answer`. The health read's origin carries `alertsUrl` (the folder's alert list).
- The three route files repeat the same "watched project key from the address" lookup.

## The real answers (measured on the owner's Grafana Cloud, 2026-12-02)
- Rules API, per rule: `state` (`inactive`, `pending`, `firing`, `recovering`), `health` (`ok`, `nodata`, `error`),
  `activeAt` (null while inactive), `alerts[]` with `state` such as `Normal`, `Normal (NoData)`, `Alerting`, `Pending`
  and `activeAt` (ISO time the instance entered that state). A rule whose query returns nothing stays `inactive` with
  `health: ok`; only its instance says `Normal (NoData)`.
- State history: `GET /api/v1/rules/history?ruleUID=<uid>&from=<s>&to=<s>&limit=<n>` (seconds) answers one data frame
  `{schema:{fields:[time, line, labels]}, data:{values:[[ms…],[line…],[labels…]]}}`; each `line` is an object with
  `previous` and `current` (`Normal`, `Normal (NoData)`, `Alerting`, `Pending`, …). Entries are not sorted. A 38-day
  range was accepted.

## Risks
- One history request per rule every minute: folders hold a handful of rules; the reads run in parallel, each bounded
  (limit 10), and a refused one only drops that rule's history.
- "Recovering" (kept firing by `keep_firing_for`) is still firing for the owner.

## Reuse
- `FoldRow` with its details table (the history), `List`/`ListItem`, `Badge` tones, `ExternalTextLink`,
  `EmptyState`, `SectionCard`, `useClientRead`, `useVisibleInterval`, the route guard (split).
