---
change_id: actions-pinned-to-sha
title: "ci: pin GitHub Actions to commit SHAs (#309)"
status: archived
roadmap_item: null
branch: claude/project-thread-ix0p1j
created: 2026-12-11
updated: 2026-12-11
archived_at: 2026-12-11
---

## Intent
Every `uses:` in `.github/workflows/` names a full commit SHA (or a local path), so a moved tag cannot run new code
with a job's permissions. Closes #309 (a minor finding of review #306).

## Context
- `ci.yml` and `publish-cli.yml` use `actions/checkout@v4`, `actions/setup-node@v4` and `actions/upload-artifact@v4`.
- The SOFTURE/AI reusable workflows in `deploy.yml` and `release.yml` are already pinned to a SHA.

## Constraints
- Same action versions the `v4` tags point at today: no behaviour change.
- No release, tag, publish or deploy.

## Notes
- Research skipped: the whole surface is the `uses:` lines listed in Context.
- Frame skipped: the review names the problem and its fix.

## Decisions (auto)
- Pin to the commit the `v4` tag points at today (checkout v4.4.0, setup-node v4.4.0, upload-artifact v4.6.2, read
  with `git ls-remote`), version in a trailing comment, so the change moves no action.
- A unit test fails on any unpinned `uses:`, so a new workflow step cannot slip back to a tag.

## Summary
Every `uses:` in `.github/workflows/` names a full commit SHA (checkout v4.4.0, setup-node v4.4.0, upload-artifact
v4.6.2, the commits `v4` pointed at); `tests/ci/actions-pinned-to-sha.test.ts` fails on any unpinned reference.

## Done
#309 closes when the pull request merges; no owner step, no release.
