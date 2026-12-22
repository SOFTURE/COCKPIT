# Implementation review: actions-deploys-are-not-auto-deploy

- Drift from the plan: none. Both sources of runs go through `readFromRuns`; the path of `deploy.yml` reads as before.
- Requests: a site only a platform deploys costs no extra read; the app of the new kind costs 18, and 30 projects with one
  such app stay under the limit (`scan-forge-requests.test.ts`).
- Left: a release deployment older than the newest 100 deployments is not found, and such a project then shows no last
  deploy. The release rule does not depend on it.
- Left: a project Actions deploys on every merge from a file other than `deploy.yml` counts as released by hand, as the
  issue asks; without releases it is never due.

Verdict: approved.
