# Plan review: e2e-stable-by-isolation

Verdict: approved with fixes applied (auto).

| # | Severity | Finding | Decision |
|---|----------|---------|----------|
| 1 | Warning | Running prepare + next start in 4 workers at once may exceed Playwright's default worker-fixture timeout. | Fixed in plan: the fixture sets its own timeout (setup, not a test assertion). |
| 2 | Warning | A spec could rely on data another spec created in the shared database. | Accepted: the full runs surface it; fix such a spec to build its own data (Tests convention). |
| 3 | Suggestion | Settling actions before navigation could hide a test that wants to navigate while an action is pending. | Accepted: no spec does (answer.spec's held answer awaits the action itself). |
| 4 | Suggestion | Dropping the second CI run loses load coverage. | Accepted: its only purpose was shared-database races, which no longer exist; 4 workers keep the load. |
