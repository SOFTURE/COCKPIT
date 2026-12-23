# Plan: bump-softure-skills-0-51-1

## Approach
Install 0.51.1, re-run the installer, and move the skills and checkout pins in `roadmap-sync.yml` and the
`context-doctor` job.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`, installer output (`.claude/`, `AGENTS.md`),
  `.github/workflows/{ci,roadmap-sync}.yml`.
- Mode: test-after; `tests/ci/context-doctor-pin.test.ts` guards the version pins.
- Done when: the lockfile and both pins name 0.51.1; both places check out with v7.0.1; the doctor exits 0; typecheck,
  lint and test are green; the pull request merges only with every CI job green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 Lockfile resolves skills 0.51.1; installer re-run; both workflow skills pins moved — 5dc5e97a
- [x] 1.2 `roadmap-sync` and `context-doctor` check out with v7.0.1 by full SHA — 5dc5e97a
- [x] 1.3 The doctor exits 0 — 5dc5e97a
- [x] 1.4 Gates green: typecheck, lint, test (254 files, 2170 tests) — 5dc5e97a
