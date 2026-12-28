# Plan: bump-softure-skills-0-55-0

## Approach
Install 0.55.0, re-run the installer, move both workflow pins and give the `context-doctor` checkout `fetch-depth: 2`.
`context/state.json` is left to `roadmap-sync`.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`, installer output (`.claude/`, `AGENTS.md`),
  `.github/workflows/{ci,roadmap-sync}.yml`.
- Mode: test-after; `tests/ci/context-doctor-pin.test.ts` guards the version pins, the doctor guards the checkout depth.
- Done when: the lockfile and both pins name 0.55.0; the doctor reports `ci-doctor-checkout-depth` before the checkout
  change and exits 0 after it; the branch does not change `context/state.json`; typecheck, lint and test are green; the
  pull request merges only with every CI job green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 Lockfile resolves skills 0.55.0; both workflow pins moved — bc3186a8
- [x] 1.2 Installer re-run; `AGENTS.md` carries the 0.55.0 rules block — bc3186a8
- [x] 1.3 `context-doctor` checks out with `fetch-depth: 2`; the doctor failed without it and exits 0 with it — bc3186a8
- [x] 1.4 `context/state.json` unchanged on the branch — bc3186a8
- [x] 1.5 Gates green: typecheck, lint, test — bc3186a8
