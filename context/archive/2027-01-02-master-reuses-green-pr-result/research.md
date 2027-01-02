# Research: master-reuses-green-pr-result

## How a push finds its pull request's result
- `GET /commits/{sha}/pulls` names the pull request; `merge_commit_sha` equal to the pushed commit tells its merge from a
  pull request that only contains the commit.
- A pull request's run tests its head merged with master as it was then. That tree is the pushed one when the two trees
  are equal **and** the head already held master as it was at the merge (`compare` with the merge's first parent:
  `behind_by` 0). Equal trees alone would not prove what was tested.
- `GET /actions/workflows/ci.yml/runs?event=pull_request&head_sha=` gives the run, its attempt and its jobs.
- All of it needs `contents`, `actions` and `pull-requests`, read only.

## Who reads master's CI
- `wt-main-ci.py` and COCKPIT's own scan (`src/forge/runs.ts`) read the run's conclusion, which stays `success` with
  skipped jobs; both also count `skipped` as passed.
- The doctor's readers look for the check `context-doctor`, which still runs on every push.
- The release and deploy workflows do not read CI results (`.github/workflows/release.yml`, `deploy.yml`). The gate before
  a deploy is the green pull request and the green master; both stay.

## What a skipped job can break
- A required check whose job is skipped counts as passed. `needs` alone skips a job when the needed one fails, so the
  condition must hold `!cancelled()` and compare with the plain yes.
- A new job would also have to become a required check, which is a repository setting. `context-doctor` is required already
  and runs on every event in seconds, so the decision is a step of it.
- No job fills a cache that only a push to master could fill, except npm's: after a lockfile change a pull request may
  download packages again, seconds per job.

## Not covered
- The commit `roadmap-sync` pushes after a merge has no pull request and keeps the full run, as the item says. Outside a
  running roadmap that is rare: 1 commit in the measured week. While a roadmap runs, every merge brings one.
