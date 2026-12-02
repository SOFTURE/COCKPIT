---
change_id: monitoring-alert-states
title: "Every alert rule with its state and history"
status: archived
roadmap_item: MON-3
branch: claude/project-thread-71qgq3
created: 2026-12-02
updated: 2026-12-02
archived_at: 2026-12-02
---

## Intent
On a project's Monitoring tab, a section lists every alert rule of the project's Grafana folder (the folder its health
read resolved) with its state (firing, error, pending, no data, normal), since when it is in that state, and its last
state changes (up to 10 over the last 30 days, from Grafana's state history API), firing first. Each rule opens to its
history; a rule whose history Grafana refuses still shows its state. A link opens the folder's alert list in Grafana.
It reads Grafana only while the tab is on screen and refreshes every minute while the page is visible, like the other
sections. A failure shows a code-only state; a folder without rules and a project without a folder say so.

## Context
> ### MON-3: Every alert rule with its state and history
> - **Outcome:** a section lists every alert rule of the project's Grafana folder (the one health reads) with its state
>   (firing, pending, normal, plus no data and error), since when, and its last state changes (up to 10, from Grafana's
>   state history API), firing first; refreshed with the tab.
> - **Tests:** unit: rules to rows in order, since-when, history to entries, history refused (rows without history),
>   no folder (the empty state that points to Settings), every failure code. e2e: the section on a fake Grafana.

The binding tab spec is `context/foundation/roadmaps/roadmap-monitoring.md` → `## Order` → "The tab (binding for every
item)". The owner started the roadmap monitoring on 2026-12-02; the coordinator dispatched MON-3 after MON-2 merged
(PR #249). Taken from the backlog entry (`backlog-input.md`).

## Constraints
- Owns: `src/monitoring/*alert*`, `src/monitoring/monitoring-route.ts`, `src/monitoring/monitoring-tab.tsx`,
  `src/adapters/observability/grafana-rules.ts` (reads more of the same answer),
  `app/api/projects/[owner]/[name]/monitoring/alerts/route.ts`, `messages/en.ts`, `messages/pl.ts`,
  `tests/monitoring/*`, `tests/support/grafana-fixture.ts`, `e2e/monitoring.spec.ts`, `e2e/fake-forge.ts`.
- Read-only toward Grafana and the watched repositories; the Grafana token never reaches the browser or a log (NFR-6).
- Every CI job green before the merge; no release, tag, publish or deploy without the owner's word.

## Notes
- `frame` skipped: a thin, well-specified section on a tab MON-1 built; research confirmed both Grafana endpoints on
  the owner's instance and found nothing that questions the item.

## Done
- **MON-3** `monitoring-alert-states`: the Monitoring tab lists every alert rule of the project's Grafana folder first, firing first, with its state, since when and its last 10 state changes (a rule opens to its history), a link to the folder's alert list, refreshed every minute; archived in `archive/2026-12-02-monitoring-alert-states/`
