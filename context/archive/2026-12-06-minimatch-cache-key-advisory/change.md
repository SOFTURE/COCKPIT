---
change_id: minimatch-cache-key-advisory
title: "deps: minimatch 11.0.10 for the cache-key advisory (Dependabot alert #2)"
status: archived
roadmap_item: null
branch: claude/project-thread-97p6yv
created: 2026-12-06
updated: 2026-12-06
archived_at: 2026-12-06
---

## Intent
Dependabot alert #2 (GHSA-3924-r96c-gp9w, minimatch `>= 11.0.6, <= 11.0.9`, low, development, transitive) closes:
no package in `package-lock.json` resolves to a vulnerable minimatch.

## Context
- The only vulnerable copy is `node_modules/@typescript-eslint/typescript-estree/node_modules/minimatch` 11.0.9,
  pulled by `@typescript-eslint/typescript-estree` with the range `^11.0.1`. The first patched version, 11.0.10,
  is inside that range.
- The other minimatch copies (3.1.5 for eslint and its plugins) are outside the advisory's range.

## Constraints
- Lockfile only: no new direct dependency and no `overrides` entry while the parent's range already admits the fix.
- No release, tag, publish or deploy.

## Notes
- Research skipped beyond the dependency tree in Context: a lockfile-only bump inside the declared range.
- Frame skipped: the alert names the problem and its fix.

## Decisions (auto)
- `npm update minimatch` (lockfile bump to 11.0.10) instead of an `overrides` pin: the parent's range already takes
  the patched version, so an override would only add a rule to remove later.

## Summary
`package-lock.json` resolves `@typescript-eslint/typescript-estree`'s minimatch to 11.0.10, the first version patched
for GHSA-3924-r96c-gp9w; `npm audit` reports 0 vulnerabilities.

## Done
Dependabot alert #2 closes once the pull request merges; no owner step, no release.
