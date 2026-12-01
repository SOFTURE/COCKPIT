# Plan: bump-softure-skills-0-43-0

## Approach
Install `@softure-ai/skills@^0.43.0`, re-run the installer, move the CI doctor pin, regenerate `context/state.json`,
run the doctor and the gates.

## Phase 1: Bump

- Files: `package.json`, `package-lock.json`, `.claude/softure-skills.json`, `.claude/skills/**` (installer output),
  `AGENTS.md` (managed block), `.github/workflows/ci.yml` (the `context-doctor` pin), `context/state.json`.
- Mode: test-after.
- Done when: the lockfile resolves 0.43.0; `npx softure-skills doctor` is OK; typecheck, lint and test are green; the
  pull request's CI is green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Bump

#### Automated
- [x] 1.1 Lockfile resolves `@softure-ai/skills` 0.43.0 (equal to `npm view`)
- [x] 1.2 `context_state.py write`: `schema_version` 3, `owner_queue` keeps its 5 entries with unchanged ids
- [x] 1.3 `npx softure-skills doctor`: context/ contract OK (one note, `owner-entry-incomplete`)
- [x] 1.4 CI doctor pin on 0.43.0 (`tests/ci/context-doctor-pin.test.ts` green)
- [x] 1.5 Gates green: typecheck, lint, test 1278/1278
