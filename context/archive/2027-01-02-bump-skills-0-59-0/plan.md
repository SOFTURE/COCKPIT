# Plan: bump-skills-0-59-0

## Approach
Raise `@softure-ai/skills`, move the workflow pins with it and re-run the installer. Replace the repository's own CI usage
report with the workflow the installer prints, and set its limits from a measurement. The pin guard in
`tests/ci/context-doctor-pin.test.ts` covers the new pin too.

## Phase 1: Bump and the report

- Files: `package.json`, `package-lock.json`, `.github/workflows/{ci,roadmap-sync,ci-usage}.yml`, `AGENTS.md`,
  `.claude/**`, `context/workflow.json`, `README.md`, `scripts/ci-usage/`, `tests/ci/`.
- Mode: test-after.
- Done when: the gates are green; the pull request merges only with every CI job green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump and the report

#### Automated
- [x] 1.1 The lockfile resolves `@softure-ai/skills` to 0.59.0 and nothing else moves — 649aa396
- [x] 1.2 The pin guard fails with the old pin in `ci.yml` and passes with the new ones — 649aa396
- [x] 1.3 Gates green: typecheck, lint, test — 649aa396
- [x] 1.4 The doctor exits 0 and no longer notes `ci-usage-missing` — 649aa396
- [x] 1.5 `softure-skills ci-usage` exits 1 with the default limit and 0 with the new ones — 649aa396
