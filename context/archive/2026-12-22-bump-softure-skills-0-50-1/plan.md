# Plan: bump-softure-skills-0-50-1

## Approach
Install 0.50.1, re-run the installer, move the two workflow pins, and confirm the state and the doctor stay clean.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`, installer output (`.claude/`, `AGENTS.md`),
  `.github/workflows/{ci,roadmap-sync}.yml`.
- Mode: test-after; no project code changes.
- Done when: the lockfile and both pins name 0.50.1; the doctor exits 0 with no edits; typecheck, lint and test are
  green; `wt-main-ci.py` gives a verdict on the main branch's head; the pull request's CI is green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 Lockfile resolves skills 0.50.1; installer re-run; both workflow pins moved — 7584423
- [x] 1.2 `softure-skills state` and `doctor --fix --write` run; the doctor exits 0: 0 edits, 0 failures — 7584423
- [x] 1.3 Gates green: typecheck, lint, test: 238 files, 1976 tests — 7584423
- [x] 1.4 `wt-main-ci.py` gives a verdict on the main branch's head: green on 7be38ad — 7584423
