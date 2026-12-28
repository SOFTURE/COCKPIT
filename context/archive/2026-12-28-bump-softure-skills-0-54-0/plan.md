# Plan: bump-softure-skills-0-54-0

## Approach
Install 0.54.0, re-run the installer and move both workflow pins. `context/state.json` is left to `roadmap-sync`.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`, installer output (`.claude/`, `AGENTS.md`),
  `.github/workflows/{ci,roadmap-sync}.yml`.
- Mode: test-after; `tests/ci/context-doctor-pin.test.ts` guards the version pins.
- Done when: the lockfile and both pins name 0.54.0; the branch does not change `context/state.json`; the doctor exits 0,
  also with `--base origin/master`; typecheck, lint and test are green; the pull request merges only with every CI job
  green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 Lockfile resolves skills 0.54.0; both workflow pins moved — 252895bb
- [x] 1.2 Installer re-run; `AGENTS.md` carries the 0.54.0 rules block — 252895bb
- [x] 1.3 `context/state.json` unchanged on the branch; the doctor exits 0, also with `--base origin/master` — 252895bb
- [x] 1.4 Gates green: typecheck, lint, test — 252895bb
