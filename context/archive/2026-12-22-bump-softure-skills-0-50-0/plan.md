# Plan: bump-softure-skills-0-50-0

## Approach
Install 0.50.0, re-run the installer, move the two workflow pins, regenerate the state, run `doctor --fix --write`, and
teach the state reader version 5.

## Phase 1: Bump and read version 5

- Files: `package.json`, `package-lock.json`, `.claude/` and the managed block of `AGENTS.md` (installer output),
  `.github/workflows/{ci,roadmap-sync}.yml`, `context/state.json`, `src/state/state-schema.ts`,
  `tests/state/state-schema.test.ts`, `e2e/fake-forge.ts`, `e2e/inbox.spec.ts`, `CHANGELOG.md`.
- Mode: TDD for the reader; the bump has no project code.
- Contract: `schema_version` 5 parses; `release_pending` and an entry's `after_release` are kept; both are optional, so
  versions 2 to 4 are unchanged; version 6 is invalid.
- Done when: the lockfile and both pins name 0.50.0; the committed state is version 5 and the reader accepts it; the
  doctor exits 0; typecheck, lint, test, build and e2e are green; the pull request's CI is green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump and read version 5

#### Automated
- [x] 1.1 Lockfile resolves skills 0.50.0; installer re-run; both workflow pins moved — 08cc9d2
- [x] 1.2 `softure-skills state` and `doctor --fix --write` run; the doctor exits 0: 0 edits, 0 failures — 08cc9d2
- [x] 1.3 The reader accepts version 5 with its new fields; its tests fail without the change: 4 failed before, 26 pass after — 08cc9d2
- [x] 1.4 Gates green: typecheck, lint, test: 238 files, 1976 tests — 08cc9d2
- [x] 1.5 Build and the inbox e2e with a version 5 project green: 8 inbox and scan specs; the full suite runs in CI — 08cc9d2
