# Plan: bump-skills-0-58-0

## Approach
Raise `@softure-ai/skills`, move both workflow pins with it, and re-run the installer so the skills and the managed
block in `AGENTS.md` follow. The pin guard in `tests/ci/context-doctor-pin.test.ts` proves the pins; the app's code does
not change, so no new test is needed.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`, `.github/workflows/ci.yml`, `.github/workflows/roadmap-sync.yml`,
  `AGENTS.md`, `.claude/skills/**`, `.claude/softure-skills.json`.
- Mode: test-after.
- Done when: the gates are green; the pull request merges only with every CI job green, `e2e` and `context-doctor` included.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 The lockfile resolves `@softure-ai/skills` to 0.58.0 and nothing else moves — 055c7741
- [x] 1.2 The pin guard fails with the old pins and passes with the new ones — 055c7741
- [x] 1.3 Gates green: typecheck, lint, test (256 files, 2198 tests) — 055c7741
- [x] 1.4 `npx --no softure-skills doctor --fix --write` leaves no failure; the doctor exits 0 — 055c7741
