---
change_id: monitoring-recent-log-lines
title: "The last error and warning log lines"
status: archived
roadmap_item: MON-2
branch: claude/project-thread-mv4rmu
created: 2026-12-02
updated: 2026-12-02
archived_at: 2026-12-02
---

## Intent
Below the chart on a project's Monitoring tab, a section lists the project's last 50 ERROR and WARN log lines, newest
first: time in the app's time zone, level, service (`service_name`), and the message on one line that opens to the
whole message. A link opens Grafana Explore on the same selector and window. It reads the same window as the chart
(`?window=`) and refreshes with it, every minute while the page is visible. A failure shows the code-only states; an
empty window says nothing was logged.

## Context
> ### MON-2: The last error and warning log lines
> - **Outcome:** below the chart, the last ~50 ERROR and WARN log lines of the project (newest first): time in the
>   owner's time zone, level, service (`service_name`), message (one line, expandable), and a link to Grafana Explore on
>   the same selector and window; refreshed with the chart.
> - **Tests:** unit: the query body (`queryType: range`, limit 50, direction backward), frames to lines, a long message
>   cut, every failure code, the Explore link. e2e: the list on a fake Grafana and its empty state.

The binding tab spec is `context/foundation/roadmaps/roadmap-monitoring.md` → `## Order` → "The tab (binding for every
item)". The owner started the roadmap monitoring on 2026-12-02; the coordinator dispatched MON-2 after MON-1 merged
(PR #248). Taken from the backlog entry (`backlog-input.md`).

## Constraints
- Owns: `src/monitoring/read-log-lines.ts`, `src/monitoring/log-lines*.ts(x)`, `src/monitoring/monitoring-tab.tsx`,
  `app/api/projects/[owner]/[name]/monitoring/lines/route.ts`, `messages/en.ts`, `messages/pl.ts`, `tests/monitoring/*`,
  `e2e/monitoring.spec.ts`, `e2e/fake-forge.ts` (the fake Grafana's log lines).
- Read-only toward Grafana and the watched repositories; the Grafana token never reaches the browser or a log (NFR-6).
- Every CI job green before the merge; no release, tag, publish or deploy without the owner's word.

## Notes
- `frame` skipped: the item is a thin, well-specified section on a tab MON-1 already built; research found nothing that
  questions it.

## Done
- **MON-2** `monitoring-recent-log-lines`: the Monitoring tab lists the newest 50 ERROR and WARN log lines of the chart's window (time, level, service, message that opens whole) with a link to Grafana Explore, refreshed every minute; archived in `archive/2026-12-02-monitoring-recent-log-lines/`
