# Implementation review: ci-reads-main-branch-checks

Verdict: approve. No drift from the plan.

| # | Severity | Finding | Decision |
| - | -------- | ------- | -------- |
| 1 | Check | `findMainBranchCiRuns` keeps `ci.yml` first, so every SOFTURE project's CI reads as before; existing scan and history tests pass unchanged. | OK |
| 2 | Check | Zero-job read happens only for failed candidate runs with an id; a rate limit stops the scan like the other reads; any other failed jobs read keeps the run (no silent green). | OK |
| 3 | Check | History uses the same main-branch rule (`isMainBranchCiRun`), so the project page and the overview agree on where CI comes from. | OK |
| 4 | Suggestion | The history list still shows a never-started run as failed (it lists runs, it decides nothing). | Left as is: out of #326's scope, no broken state follows from it. |
| 5 | Check | Tests: picking (6 cases), scan (main push checks, scheduled run ignored, zero-job PR run dropped, zero-job main run → no CI, red run with jobs kept), history (push checks as CI); each failed before the source change. | OK |
