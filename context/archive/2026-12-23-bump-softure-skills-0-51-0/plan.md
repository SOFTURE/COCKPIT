# Plan: bump-softure-skills-0-51-0

## Approach
Install 0.51.0, re-run the installer, move the two workflow pins, and write the command as `npx --no softure-skills`
wherever the project tells someone to run it.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`, installer output (`.claude/`, `AGENTS.md`),
  `.github/workflows/{ci,roadmap-sync}.yml`, `messages/{en,pl}.ts`, `src/forge/issues.ts` with its test, comments in
  `src/doctor/read-doctor.ts`, `src/overview/build-overview.ts` and `tests/overview/build-overview.test.ts`,
  `context/foundation/{prd,shape-notes}.md`.
- Mode: TDD for the repair issue text, test-after for the rest.
- Done when: the lockfile and both pins name 0.51.0; the doctor exits 0; no bare command is left outside history and
  sample logs; typecheck, lint and test are green; the pull request merges only with every CI job green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 Lockfile resolves skills 0.51.0; installer re-run; both workflow pins moved — 8c2caa3b
- [x] 1.2 `softure-skills state` run; the doctor exits 0 — 8c2caa3b
- [x] 1.3 No bare command left outside history and sample logs; repair issue test red first, then green (1 of 7 red on the old text) — 8c2caa3b
- [x] 1.4 Gates green: typecheck, lint, test (254 files, 2170 tests) — 8c2caa3b
