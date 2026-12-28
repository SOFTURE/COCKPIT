# Plan: bump-softure-skills-0-53-0

## Approach
Install 0.53.0, re-run the installer, move both workflow pins and regenerate the state file.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`, installer output (`.claude/`, `AGENTS.md`),
  `.github/workflows/{ci,roadmap-sync}.yml`, `context/state.json` when it changes.
- Mode: test-after; `tests/ci/context-doctor-pin.test.ts` guards the version pins.
- Done when: the lockfile and both pins name 0.53.0; `AGENTS.md` has the Performance block; the doctor exits 0;
  typecheck, lint and test are green; the pull request merges only with every CI job green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 Lockfile resolves skills 0.53.0; both workflow pins moved — c8e87aa3
- [x] 1.2 Installer re-run; `AGENTS.md` carries the Performance block — c8e87aa3
- [x] 1.3 `context/state.json` regenerated and the doctor exits 0 — c8e87aa3
- [x] 1.4 Gates green: typecheck, lint, test — c8e87aa3
