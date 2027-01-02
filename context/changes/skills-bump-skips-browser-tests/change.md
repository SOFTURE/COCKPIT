---
change_id: skills-bump-skips-browser-tests
title: "A skills bump skips the browser tests"
status: new
roadmap_item: CU-2
branch: null
created: 2027-01-02
updated: 2027-01-02
---

## Intent
A pull request that changes only the installed skills, their version and `context/` passes without e2e and the deploy dry run.

## Context
From `context/foundation/roadmap.md`:

> ### CU-2: A skills bump skips the browser tests
> - **Change ID:** `skills-bump-skips-browser-tests`
> - **Status:** ready
> - **Outcome:** a pull request that changes only the installed skills, their version and `context/` passes without e2e and the deploy dry run
> - **Prerequisites:** CU-1 (the same workflow file)
> - **Touches (estimate):** `.github/workflows/ci.yml`, `tests/ci/`
> - **Size:** S
> - **Input:** context/changes/skills-bump-skips-browser-tests/change.md
> - **Unknowns:** how to prove from the lockfile that no other package moved (owner: research; blocks: no)
> - **Risk:** a runtime package slipping through as a skills bump. Must not be lost: gates and `context-doctor` on every pull request, and the full set for any other file or package; when in doubt everything runs. The required checks must still report
> - **Baseline:** 6 such pull requests in the week, 67 minutes of e2e and deploy dry run. Estimated saving: **about 65 minutes a week**; measured with the `ci-usage` workflow before and after
> - **PRD refs:** F-1

The required checks are `gates`, `e2e`, `deploy-dry-run`, `cli-package` and `context-doctor`. A job skipped by its `if:` reports
as passed to the ruleset; a workflow skipped by a path filter does not report at all and would block the merge.

Measurement: `context/archive/2027-01-02-ci-usage-measured-weekly/research.md`.

## Constraints
- Owns `.github/workflows/ci.yml` while it runs.
- No release, no deploy; tests before a merge, the gate before a deploy and the security scans stay (the owner, SOFTURE/COCKPIT#429).

## Notes
- Started by the owner's cockpit issue SOFTURE/COCKPIT#429 (2027-01-02), which promoted the roadmap.
