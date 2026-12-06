# Plan: minimatch-cache-key-advisory

## Approach
Run `npm update minimatch` so the lockfile resolves typescript-estree's minimatch to 11.0.10, then prove nothing
that uses it (lint, through typescript-eslint) changed behaviour.

## Decisions (auto)
- See change.md `## Decisions (auto)`.

## Phase 1: Bump minimatch in the lockfile (test-after)
- Files: `package-lock.json`.
- Done when: `npm ls minimatch --all` lists no 11.0.6–11.0.9; `npm audit` reports 0 vulnerabilities; typecheck, lint
  and unit tests pass; the pull request's CI (gates, e2e, deploy-dry-run, cli-package, context-doctor) is green;
  Dependabot alert #2 is `fixed` after the merge.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump minimatch in the lockfile

#### Automated
- [x] 1.1 `npm ls minimatch --all` lists only 3.1.5 (6x) and 11.0.10 (1x); `npm audit`: found 0 vulnerabilities — 3a9eb69
- [x] 1.2 typecheck, lint (`eslint . --max-warnings 0`, language check) and unit tests pass: 1717 passed (216 files) — 3a9eb69
