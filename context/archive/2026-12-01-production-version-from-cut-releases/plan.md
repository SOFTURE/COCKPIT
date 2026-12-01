# Plan: production-version-from-cut-releases

## Approach
Read the deployed version from a passed `workflow_dispatch` run whose ref is a release tag, and add the release
report job to the app's deploy workflow. One phase, TDD.

## Phase 1: Version from cut releases

- Files: `src/adapters/deploy/read-deploy.ts` (`getRunTag` takes the release tags), `.github/workflows/deploy.yml`
  (`report` job), `tests/adapters/read-deploy.test.ts`, `tests/deploy/production-stack.test.ts`.
- Mode: TDD. New tests first, seen red.
- Contract: `getRunTag(run, releaseTags)` returns the ref for a `release` run, or for any run whose ref is in
  `releaseTags`; otherwise null. `production`, `last.version` and the waiting reads follow.
- Done when: a dispatched run on a release tag names production and the last version; a dispatched run on a branch
  names neither; the deploy workflow has the pinned `report` job; gates green; the pull request's CI green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Version from cut releases

#### Automated
- [x] 1.1 New adapter tests red before the fix (dispatched run on `v2026.11.30-2`: production null), green after — 19f4a84
- [x] 1.2 Branch-dispatched run stays without a version (existing `main` cases unchanged, new case green) — 19f4a84
- [x] 1.3 `report` job guard and the four-pin guard red before the workflow change, green after — 19f4a84
- [x] 1.4 Gates green: typecheck, lint (language scan), test 1214/1214 — 19f4a84
- [x] 1.5 Pull request CI green (gates, e2e, deploy-dry-run, cli-package, context-doctor) on 19f4a84: run 46600543509
