# Plan: monitoring-recent-log-lines

## Approach
A second section card on the Monitoring tab, under the chart: "Latest ERROR and WARN log lines". Its client part reads a
new route `/api/projects/<owner>/<name>/monitoring/lines?window=` (same window as the chart, same 60 s visible refresh).
The route shares MON-1's guard (session → watched → Grafana → data source → folder) and runs one log query on
`/api/ds/query` (`queryType: "range"`, `maxLines: 50`, `direction: "backward"`) on the selector of both levels; the
answer is the lines (id, time, level, service, message cut at 2,000 characters) and the Explore link on the same
selector and window. Each line is a `FoldRow`: one line of message, time and service under it, the level badge on the
right; opened, the whole message and a details table.

## Key decisions
- One selector for both levels (`severity_text=~"(?i)error|fatal|warn|warning"`): one query, Loki orders them.
- Level from `labels.severity_text` (then `detected_level`): error|fatal → ERROR, warn|warning → WARN.
- The guard is extracted from `answerLogSeries` into one shared function both routes call (no duplicated checks).
- The Explore link is built on the server (it needs Grafana's URL) and sent in the answer, like the health chip's link.
- The external Grafana link becomes `src/shell/external-link.tsx`, used by the health chip and this section.

## Phase 1: Read, route, section (TDD for the pure parts)
- 1.1 `src/monitoring/log-lines.ts` (answer schema) and `read-log-lines.ts` (query body, frames → lines, cut, Explore
  URL, failure codes) with `tests/monitoring/read-log-lines.test.ts`.
- 1.2 Shared guard + `answerLogLines` in `log-lines-route.ts`, route file, `tests/monitoring/log-lines-route.test.ts`.
- 1.3 `log-lines-section.tsx` (client), `log-lines-list.tsx`, tab wiring, shared external link, copy en/pl, a render
  test of the list.
- 1.4 Gates: typecheck, lint, test.
Done when: the gates pass and every unit test requirement of MON-2 has a test.

## Phase 2: e2e and evidence
- 2.1 Fake Grafana answers log lines for monitor-busy-app (errors and warnings, one long multi-line message), none for
  monitor-quiet-app; `e2e/monitoring.spec.ts`: the list (order, level, service, time, open a row, Explore link), the 7-day
  window, the empty state, phone/desktop layout without sideways scroll; web-first helpers only.
- 2.2 Build and full e2e green.
- 2.3 Evidence 1280/390 light/dark of the list and its empty state, saved to the project files.
- 2.4 PR CI green on every job.

## Progress
### Phase 1: Read, route, section
- [x] 1.1 Read and answer schema with unit tests (`tests/monitoring/read-log-lines.test.ts`, 28 tests) — 804ebee
- [x] 1.2 Shared guard `src/monitoring/monitoring-route.ts` (MON-1's route now uses it), route answer with unit tests (`tests/monitoring/log-lines-route.test.ts`) — 804ebee
- [x] 1.3 Section, list (theme FoldRow), tab, shared `src/shell/external-text-link.tsx`, copy en/pl, render test (`tests/monitoring/log-lines-list.test.tsx`) — 804ebee
- [x] 1.4 Gates green: typecheck, lint, test (199 files) — 804ebee
### Phase 2: e2e and evidence
- [x] 2.1 Fake Grafana log lines (`e2e/fake-forge.ts`) and 4 new tests in `e2e/monitoring.spec.ts` (8 in the file) — 804ebee
- [x] 2.2 Build and `e2e/monitoring.spec.ts` green locally twice in a row (8/8, 42 s); the full suite runs in the PR's e2e job
- [x] 2.3 Evidence 1280/390 light/dark saved and inspected: `/mnt/project-files/cockpit/evidence/monitoring-recent-log-lines/` (04-lines-24h, 05-line-open, 06-lines-empty, 12 files)
- [x] 2.4 Pull request CI green on every job (gates, e2e, deploy-dry-run, cli-package, context-doctor), checked on the final head before the merge
