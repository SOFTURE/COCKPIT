# Plan review: packages-group-and-project-tabs

Verdict: approve with fixes applied.

| # | Severity | Finding | Decision |
| --- | --- | --- | --- |
| 1 | Warning | The roadmap asks for the full name in each tab's `title`; `TabBarItem` has no `title`. | Accepted: filed SOFTURE/AI#1658, no local `linkComponent` workaround; the chosen card's heading keeps `owner/name`. Recorded in the plan's decisions. |
| 2 | Warning | `row-facts.spec` and `grouped-other-lists.spec` read Packages cards that would be hidden. | Accepted: both specs in 1.4. |
| 3 | Suggestion | BD-2 runs in parallel and bumps the theme; a bump here would conflict in the lockfile. | Accepted: no bump (0.51.0 has the status). |
| 4 | Suggestion | Shared e2e DB per worker holds other specs' groups; the default group is not fixed. | Accepted: e2e opens groups by clicking their tab or via `?project=`, never relies on the default. |
