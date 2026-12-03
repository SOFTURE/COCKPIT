# Implementation review: e2e-stable-by-isolation

Verdict: approved (auto, autonomous mode). Reviewed against plan.md.

| # | Severity | Finding | Decision |
|---|---|---|---|
| 1 | Warning | `SCAN_INTERVAL_MINUTES=off` first dropped the scan queue's schedule, and Scan now then failed with `jobs.not_a_schedule` (32 failures in the first run after). | Fixed in c2f305f: `off` keeps the longest period (`7d`); the gap is SOFTURE/AI#1642. |
| 2 | Warning | Two specs relied on another spec's data in the shared database (team.spec read the global `baseURL`, repository-picker matched a repository another spec watched). | Fixed in be661f2: team.spec takes the `baseURL` fixture, the picker types a fragment only its own repository has. |
| 3 | Warning | `actions-workflow-run` took 27 s of its 30 s budget and timed out under extra load. | Fixed in 246a8a4: split into three serial tests, each under 10 s. |
| 4 | Warning | Under extra load the Settings hint test aimed at the "?" before the repository list had rendered, and the layout moved under the press. `boundingBox` was not in the one-shot read rule. | Fixed in 4cde39b: the test waits for the list; `boundingBox` reads are linted like the other one-shot reads. |
| 5 | Suggestion | A worker that restarts after a failed test rebuilds its database from scratch (e2e/prepare.ts wipes it), while the fake forge keeps its state across workers. | Left: no spec depends on another file's data any more, and retries stay off, so a restarted worker never re-runs a test against old forge data. |
| 6 | Suggestion | `--repeat-each` cannot be used as a stress check while the fake forge keeps state across repeats. | Recorded under Decisions in change.md; stress is full runs. |

No drift from the plan. Every spec keeps its assertions; the only changed expectations are reads that now retry
until the page shows what they check (`toPass` / `expect.poll`). The `polish`, `slow-list`, `slow-workflows` and
`refresh` projects keep their own servers.
