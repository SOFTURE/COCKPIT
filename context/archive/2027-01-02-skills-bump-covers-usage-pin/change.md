---
change_id: skills-bump-covers-usage-pin
title: "A skills bump stays a skills bump when the usage workflow pins the skills too"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-cyo2ey
created: 2027-01-02
updated: 2027-01-02
archived_at: 2027-01-02
---

## Intent
A skills bump that also moves the version in `ci-usage.yml` still skips the e2e and the deploy dry run.

## Context
SOFTURE/COCKPIT#434 takes the weekly usage report from `@softure-ai/skills`, so `ci-usage.yml` gets a third version pin.
The rule of `skills-bump-skips-browser-tests` knows two workflows, so every later bump would run in full.

## Constraints
- Only the pinned version may differ in that file, as in the other two.

## Notes
- Research skipped: the pull request above shows the whole change.
- The pull request also adds CU-4 to the roadmap: the last point of the owner's order (#429) had no item.

## Done
The rule knows `ci-usage.yml`, and a test fails when a workflow pins the skills without the rule knowing it. No owner step.
