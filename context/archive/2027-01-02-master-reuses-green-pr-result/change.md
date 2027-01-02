---
change_id: master-reuses-green-pr-result
title: "Master reuses the green result of its pull request"
status: archived
roadmap_item: CU-1
branch: claude/nice-hypatia-cyo2ey
created: 2027-01-02
updated: 2027-01-02
archived_at: 2027-01-02
---

## Intent
A merge whose tree its pull request already tested green skips gates, e2e, deploy-dry-run and cli-package on master; any other push to master runs them all.

## Context
From `context/foundation/roadmap.md`:

> ### CU-1: Master reuses the green result of its pull request
> - **Change ID:** `master-reuses-green-pr-result`
> - **Status:** ready
> - **Outcome:** a merge whose tree its pull request already tested green skips gates, e2e, deploy-dry-run and cli-package on master; any other push to master runs them all
> - **Prerequisites:** —
> - **Touches (estimate):** `.github/workflows/ci.yml`, `tests/ci/`
> - **Size:** M
> - **Input:** context/changes/master-reuses-green-pr-result/change.md
> - **Unknowns:** how a push finds its pull request's result by tree and not by name (owner: research; blocks: no); what the readers of master's CI (the doctor, `wt-main-ci.py`, COCKPIT's own scan) make of skipped jobs (owner: research; blocks: no)
> - **Risk:** an untested commit reaching master as green. Must not be lost: every check before a merge, and a full run whenever the tree differs, the result is missing or the push has no pull request; `context-doctor` keeps running on every push. What is lost: a second run that could show a flaky test
> - **Baseline:** 223 job minutes a week on `push`, without `context-doctor`. Estimated saving: **about 220 minutes a week**; measured with the `ci-usage` workflow before and after
> - **PRD refs:** F-1

All 14 merges from 2026-12-26 to 2027-01-02 gave master the same tree as the head of their pull request. AGENTS.md (CI) requires
every `ci` job before a merge; that stays. Pushes by `roadmap-sync` have no pull request and keep the full run.

Measurement: `context/archive/2027-01-02-ci-usage-measured-weekly/research.md`.

## Constraints
- Owns `.github/workflows/ci.yml` while it runs.
- No release, no deploy; tests before a merge, the gate before a deploy and the security scans stay (the owner, SOFTURE/COCKPIT#429).

## Notes
- Started by the owner's cockpit issue SOFTURE/COCKPIT#429 (2027-01-02), which promoted the roadmap.
- Frame skipped: the roadmap item fixed the outcome from a measurement.
- The decision was drafted while researching, before the plan was written down.
- Archived 2027-01-02: the first merge that reuses its result is read on master right after this one.

## Decisions (auto)
- Where the decision runs → a step of `context-doctor`: no new job, no new required check.
- A result green only on a rerun → not reused.

## Roadmap handoff
- **Status:** done
- **Done:** a merge whose exact tree its pull request tested green on the first attempt runs only `context-doctor` on master; every other push and every doubt runs everything
