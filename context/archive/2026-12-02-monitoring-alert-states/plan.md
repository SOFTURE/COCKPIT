# Plan: monitoring-alert-states

## Approach
A third section card on the Monitoring tab, placed first (alerts are the most urgent read and do not depend on the
window): "Alert rules". Its client part reads a new route `/api/projects/<owner>/<name>/monitoring/alerts` every
minute while the page is visible. The route passes the shared checks without the logs data source, reads the folder's
rules (extended `getGrafanaRuleStates`) and, in parallel, each rule's last 10 state changes of the last 30 days, and
answers rows sorted firing, error, pending, no data, normal (then by title), each with since-when and its history (or
null when Grafana refused it), plus the folder's alert list link. Each row is a `FoldRow`: the title, "since …" under
it, the state badge on the right; opened, the history table (time → "from → to").

## Key decisions
- State of a rule: the most severe of its rule state, its health and its instances' states. `Alerting`/`firing`/
  `recovering` → firing; `Pending` → pending; `Error` or `(Error)` → error; `NoData` or `(NoData)` → no data; else normal.
- Since when: the earliest `activeAt` of the instances in the rule's state, else the rule's `activeAt`, else the newest
  history entry into that state, else unknown.
- History entries whose mapped states are equal are dropped (a reason change only).
- The guard is split: `checkMonitoringAccess` (session, watched, Grafana) shared by both shapes; logs routes still add
  the data source check. One shared `findWatchedProjectKey` for the three route files.
- Fixtures: a new fictional project monitor-alerts-app (its own folder: firing, error, pending, no data, normal; one
  rule's history refused), watched only by the monitoring spec.

## Phase 1: Read, route, section (TDD for the pure parts)
- 1.1 `src/monitoring/alert-states.ts` (answer schema), `read-alert-states.ts` (state mapping, since-when, history
  frames, order, failure codes), extended `grafana-rules.ts`; `tests/monitoring/read-alert-states.test.ts`.
- 1.2 Split guard, `alert-states-route.ts`, route file, shared project-key lookup; `tests/monitoring/alert-states-route.test.ts`.
- 1.3 `alert-states-section.tsx` (client), `alert-states-list.tsx`, tab wiring, copy en/pl, a render test of the list.
- 1.4 Gates: typecheck, lint, test.
Done when: the gates pass and every unit test requirement of MON-3 has a test.

## Phase 2: e2e and evidence
- 2.1 Fake Grafana: rule instances with `activeAt`, health, and `/api/v1/rules/history`; `e2e/monitoring.spec.ts`: order,
  states, since, open a row (history), refused history, the alert list link, the refresh on Playwright's clock, empty
  folder, no folder, phone/desktop layout; web-first helpers only.
- 2.2 Build and the monitoring spec green twice in a row; full e2e in CI.
- 2.3 Evidence 1280/390 light/dark, saved to the project files and inspected.
- 2.4 PR CI green on every job.

## Progress
### Phase 1: Read, route, section
- [x] 1.1 Read and answer schema with unit tests (`tests/monitoring/read-alert-states.test.ts`, 31 tests) — 1f2b5b5
- [x] 1.2 Split guard (`answerMonitoringFolderRoute` in `src/monitoring/monitoring-route.ts`), shared `find-watched-project-key.ts` for the three route files, route answer with unit tests (`tests/monitoring/alert-states-route.test.ts`) — 1f2b5b5
- [x] 1.3 Section (first on the tab), list (theme FoldRow), copy en/pl, render test (`tests/monitoring/alert-states-list.test.tsx`) — 1f2b5b5
- [x] 1.4 Gates green: typecheck, lint, test (202 files) — 1f2b5b5
### Phase 2: e2e and evidence
- [x] 2.1 Fake Grafana instance states and `/api/v1/rules/history` (`e2e/fake-forge.ts`, project monitor-alerts-app) and 3 new tests in `e2e/monitoring.spec.ts` (11 in the file) — 1f2b5b5
- [x] 2.2 Build and `e2e/monitoring.spec.ts` green locally twice in a row (11/11, 51 s and 48 s); the full suite runs in the PR's e2e job
- [x] 2.3 Evidence 1280/390 light/dark saved and inspected: `/mnt/project-files/cockpit/evidence/monitoring-alert-states/` (01-alerts, 02-alert-open, 8 files)
- [x] 2.4 Pull request CI green on every job (gates, e2e, deploy-dry-run, cli-package, context-doctor), checked on the final head before the merge
