# Plan: bump-softure-skills-0-56-0

## Approach
Install 0.56.0, re-run the installer, move both workflow pins, then run the new doctor and fix whatever it names.
`context/state.json` is left to `roadmap-sync`.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`, installer output (`.claude/`, `AGENTS.md`),
  `.github/workflows/{ci,roadmap-sync}.yml`.
- Mode: test-after; `tests/ci/context-doctor-pin.test.ts` guards the version pins, the doctor guards `context/`.
- Done when: the lockfile and both pins name 0.56.0; the 0.56.0 doctor exits 0 without a baseline; the branch does not
  change `context/state.json`; typecheck, lint and test are green; the pull request merges only with every CI job green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 Lockfile resolves skills 0.56.0; both workflow pins moved — 93bd86d2
- [x] 1.2 Installer re-run; `AGENTS.md` carries the 0.56.0 rules block — 93bd86d2
- [x] 1.3 The 0.56.0 doctor exits 0 with no baseline — 93bd86d2
- [x] 1.4 `context/state.json` unchanged on the branch — 93bd86d2
- [x] 1.5 Gates green: typecheck, lint, test — 93bd86d2
