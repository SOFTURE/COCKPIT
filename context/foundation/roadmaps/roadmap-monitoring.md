---
project: "COCKPIT"
roadmap: monitoring
version: 1
status: waiting
backlog: context/backlog/roadmap-monitoring/
trigger: "the owner starts it in COCKPIT's own project chat"
updated: 2026-12-02
---

# Roadmap monitoring: a project's logs and alerts, live, on its own tab

> Queued (WORKFLOW §5.1). Recorded only: the owner asked (2026-12-02) to plan it and build nothing yet. It waits for
> the owner's word to start it, given in COCKPIT's own project chat, and runs after the roadmap plan-board.
>
> Run-wide orders, read by orchestrators (not parsed):
> - Push main branch: no
> - Release: one release and one deploy after MON-1..MON-3 are merged, on the owner's word (`release.owner: true`)
> - Parallelism: MON-1 first; MON-2 and MON-3 after it, one at a time (both touch the same tab)
> - Owner at the keyboard: none
> - Source: the owner's feedback of 2026-12-02 (F-1 below), not a PRD revision; the archived roadmap grafana-health
>   (GH-1..GH-4) built the Grafana reads it extends

## At a glance

| ID | Change | Outcome | Depends on | Mode | Status |
| --- | --- | --- | --- | --- | --- |
| **MON-1** | `monitoring-error-chart` | a project's Monitoring tab charts its ERROR and WARN log records per hour over 24 hours or 7 days, live from Grafana, refreshed every minute while open | — | autonomous | done_code (2026-12-02; waiting: release) |
| **MON-2** | `monitoring-recent-log-lines` | the Monitoring tab lists the project's last ~50 ERROR and WARN log lines (time, service, message) with a link to Grafana Explore | MON-1 | autonomous | done_code (2026-12-02; waiting: release) |
| **MON-3** | `monitoring-alert-states` | the Monitoring tab shows every alert rule of the project's folder with its state (firing, pending, normal), since when, and a short state history | MON-1 | autonomous | done_code (2026-12-02; waiting: release) |

## Order

**Feedback point:**
- F-1 (owner, 2026-12-02 12:18Z, translated): "Could we have a tab that shows these logs in a nice visual form, so we
  can monitor the application live from this screen?" The owner then chose all three parts (chart, recent lines,
  alert states) on a decision card (12:44Z).

**What COCKPIT already has (master 74177a8, 2026-12-02).**
- The logs adapter (GH-4): `src/adapters/log-errors/read-log-errors.ts` counts a project's ERROR and FATAL records over
  24 hours with one instant query on Grafana's `POST /api/ds/query` (Loki), using `GRAFANA_URL`, `GRAFANA_TOKEN` and
  `GRAFANA_LOGS_DATASOURCE_UID` (`logs-adapter.ts`); selector `getErrorRecordsSelector(namespace)`
  (`{service_namespace="…"} | severity_text=~"(?i)error|fatal"`), Explore link `getExploreUrl`. Failures carry a code
  only (`refused`, `unavailable`, `query_failed`, `invalid_answer`), never the URL, token or answer (NFR-6).
- The health read: `src/adapters/observability/grafana-rules.ts` reads the folder's rules through
  `/api/prometheus/grafana/api/v1/rules?folder_uid=…`; the folder is found by `find-grafana-folder.ts` or set on the
  project's Settings tab (GH-2).
- The project page's tabs: `src/project-page/project-tabs.ts` (`PROJECT_TAB_KEYS`, `buildProjectTabs`), rendered in
  `app/(app)/projects/[owner]/[name]/page.tsx` with `PageTabs` / `TabPanel`; the shown tab lives in `?tab=`.

**The tab (binding for every item).**
- Name: tab **Monitoring** (key `monitoring`), placed right after Production; shown only when Grafana is configured
  (`getGrafanaSource` is not null). Grafana data is read only while this tab is shown, never on the other tabs or in the
  scan.
- Severity: ERROR covers `error|fatal` (the existing selector), WARN covers `warn|warning`; both case-insensitive.
- Live: the tab's client part refreshes every 60 s while the page is visible (paused when hidden), through one
  authorised route per section; the token never reaches the browser.
- A failure shows the existing code-only states (no URL, token or answer); an empty answer shows an empty state that
  says nothing was logged in the window.
- Copy in `messages/en.ts` and `messages/pl.ts`; charts from `@softure-ai/ui` / theme-notion parts and design tokens
  (a missing chart part is a SOFTURE/AI gap, filed, not a local workaround).
- Fixtures are fictional (no real project, service or log text).

### Decisions (auto)
- Queued, not active: the active roadmap is plan-board, and the owner said to build nothing now.
- One tab, three items: the chart first (it adds the tab and its refresh), then the log lines and the alert states,
  which each add a section to it.
- Prefix `MON`, not used by any other roadmap.

### Lanes
- Lane A: MON-1 → MON-2 → MON-3 (MON-2 and MON-3 both own `src/monitoring/monitoring-tab.tsx`; whichever starts second
  waits for the first to merge).

## Items

### MON-1: A chart of error and warning log records per hour
- **Change ID:** `monitoring-error-chart`
- **Status:** done_code (2026-12-02; waiting: release)
- **Outcome:** a project's Monitoring tab charts its ERROR and WARN log records per hour (two series) over the last
  24 hours or 7 days (a switch, kept in the address), from one range query on `/api/ds/query`
  (`sum by (level) (count_over_time(<selector> [1h]))`, step 1 h), refreshed every minute while the tab is open.
- **Prerequisites:** —
- **Touches (estimate):** `src/project-page/project-tabs.ts`, `app/(app)/projects/[owner]/[name]/page.tsx`,
  `src/monitoring/read-log-series.ts` (new), `src/monitoring/monitoring-tab.tsx` (new),
  `src/monitoring/log-series-chart.tsx` (new), `app/api/projects/[owner]/[name]/monitoring/series/route.ts` (new),
  `messages/en.ts`, `messages/pl.ts`, `tests/monitoring/*`, `e2e/monitoring.spec.ts`.
- **Size:** M
- **Tests:** unit: the query body for both windows, frames to hourly buckets (gaps filled with 0), every failure code,
  the tab shown only with Grafana configured, the route refuses without a session and authorisation. e2e: the tab on a
  fake Grafana with both windows and the empty state.
- **Input:** context/archive/2026-12-02-monitoring-error-chart/change.md

### MON-2: The last error and warning log lines
- **Change ID:** `monitoring-recent-log-lines`
- **Status:** done_code (2026-12-02; waiting: release)
- **Outcome:** below the chart, the last ~50 ERROR and WARN log lines of the project (newest first): time in the
  owner's time zone, level, service (`service_name`), message (one line, expandable), and a link to Grafana Explore on
  the same selector and window; refreshed with the chart.
- **Prerequisites:** MON-1
- **Touches (estimate):** `src/monitoring/read-log-lines.ts` (new), `src/monitoring/log-lines-list.tsx` (new),
  `src/monitoring/monitoring-tab.tsx`, `app/api/projects/[owner]/[name]/monitoring/lines/route.ts` (new),
  `messages/en.ts`, `messages/pl.ts`, `tests/monitoring/*`, `e2e/monitoring.spec.ts`.
- **Size:** S
- **Tests:** unit: the query body (`queryType: range`, limit 50, direction backward), frames to lines, a long message
  cut, every failure code, the Explore link. e2e: the list on a fake Grafana and its empty state.
- **Input:** context/archive/2026-12-02-monitoring-recent-log-lines/change.md

### MON-3: Every alert rule with its state and history
- **Change ID:** `monitoring-alert-states`
- **Status:** done_code (2026-12-02; waiting: release)
- **Outcome:** a section lists every alert rule of the project's Grafana folder (the one health reads) with its state
  (firing, pending, normal, plus no data and error), since when, and its last state changes (up to 10, from Grafana's
  state history API), firing first; refreshed with the tab.
- **Prerequisites:** MON-1
- **Touches (estimate):** `src/monitoring/read-alert-states.ts` (new), `src/monitoring/alert-states-list.tsx` (new),
  `src/monitoring/monitoring-tab.tsx`, `app/api/projects/[owner]/[name]/monitoring/alerts/route.ts` (new),
  `src/adapters/observability/grafana-rules.ts` (reuse), `messages/en.ts`, `messages/pl.ts`, `tests/monitoring/*`,
  `e2e/monitoring.spec.ts`.
- **Size:** M
- **Unknowns:** the state history endpoint and its answer on the owner's Grafana version
  (`/api/v1/rules/history?ruleUID=…`); research confirms it, and the section works without history when it is refused.
- **Tests:** unit: rules to rows in order, since-when, history to entries, history refused (rows without history),
  no folder (the empty state that points to Settings), every failure code. e2e: the section on a fake Grafana.
- **Input:** context/archive/2026-12-02-monitoring-alert-states/change.md

## Done
- **MON-1** `monitoring-error-chart`: the Monitoring tab charts ERROR and WARN log records per hour (24 hours or 7 days), live from Grafana, refreshed every minute; archived in `archive/2026-12-02-monitoring-error-chart/`
- **MON-2** `monitoring-recent-log-lines`: the Monitoring tab lists the newest 50 ERROR and WARN log lines of the chart's window (time, level, service, message that opens whole) with a link to Grafana Explore, refreshed every minute; archived in `archive/2026-12-02-monitoring-recent-log-lines/`
- **MON-3** `monitoring-alert-states`: the Monitoring tab lists every alert rule of the project's Grafana folder first, firing first, with its state, since when and its last 10 state changes (a rule opens to its history), a link to the folder's alert list, refreshed every minute; archived in `archive/2026-12-02-monitoring-alert-states/`

## Owner decisions and checks
