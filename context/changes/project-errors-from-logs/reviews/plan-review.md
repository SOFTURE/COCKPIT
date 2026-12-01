# Plan review: project-errors-from-logs

Verdict: approve with two fixes applied.

| # | Severity | Finding | Decision |
|---|---|---|---|
| 1 | Warning | A first draft queried the kebab-case name for every project: a project outside Grafana would show "0 log errors" and open a Production tab it does not need. | Fixed: only a project whose health read resolved a folder is queried; recorded under Key decisions. |
| 2 | Warning | A second rules-file search in the logs adapter would double the forge reads and miss GH-2's setting. | Fixed: the folder uid is passed from the health read through a per-scan map. |
| 3 | Suggestion | The order observability → logs is now load-bearing. | Accepted: a test pins the order `createGrafanaAdapters` returns. |
| 4 | Suggestion | Other e2e specs watch projects with health; with the datasource uid set they get a log row too. | Checked: the fake answers no series (0) for any other namespace; no spec asserts the absence of the row. |

## Decisions (auto)
- Mode autonomous: findings decided by the reviewer's recommendation.
