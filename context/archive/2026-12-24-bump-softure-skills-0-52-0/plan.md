# Plan: bump-softure-skills-0-52-0

## Approach
Install 0.52.0, re-run the installer, and move both workflow steps to the pinned `--ignore-scripts` form.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`, installer output (`.claude/`, `AGENTS.md`),
  `.github/workflows/{ci,roadmap-sync}.yml`.
- Mode: test-after; `tests/ci/context-doctor-pin.test.ts` guards the version pins.
- Done when: the lockfile and both pins name 0.52.0; both steps use `--ignore-scripts` with no `env:` block left; the
  doctor exits 0; typecheck, lint and test are green; the pull request merges only with every CI job green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 Lockfile resolves skills 0.52.0; installer re-run; both workflow skills pins moved — 0caf8ce7
- [x] 1.2 `roadmap-sync` and `context-doctor` run npx with `--ignore-scripts`, without the `env:` variable — 0caf8ce7
- [x] 1.3 The doctor exits 0, without `archive-handoff-missing` or `ci-npx-install-scripts` — 0caf8ce7
- [x] 1.4 Gates green: typecheck, lint, test (254 files, 2175 tests) — 0caf8ce7
