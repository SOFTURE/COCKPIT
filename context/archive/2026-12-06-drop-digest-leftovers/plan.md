# Plan: drop-digest-leftovers

## Approach
1. Delete the absence guards (config test, production-stack test and its name list, the dry-run block, the two
   unsubscribe paths in the public-paths test) and the unused import they leave.
2. Drop the mail notes from `softure.config.ts`, the team page, `README.md`, `AGENTS.md` and the shape notes.
3. PRD v7: FR-12 row and section and the v6 mail notes leave; the version history keeps v6 and adds v7.
4. Later roadmap: settled CMP-12 and CMP-20 leave; one owner step (Polish owner fields) asks the owner to delete the
   leftover mail values in the GitHub `production` environment, since only the owner can.
5. Regenerate `context/state.json`.

## Key decisions
- History (CHANGELOG, archives, PRD version history) and migration `projects/0020` with its test stay: forward-only
  and immutable records.
- `KEY_PACKAGES`, the auth Polish dictionary and the Grafana contact point are not COCKPIT's mail and stay.

## Phase 1: Remove the leftovers

- Files: listed in Approach.
- Mode: test-after (removal).
- Done when: gates green (typecheck, lint with the language scan, test); the grep above finds nothing outside the
  kept places; `bash -n scripts/deploy-dry-run.sh`; every CI job green on the pull request.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Remove the leftovers

#### Automated
- [x] 1.1 Guards, notes, PRD, shape notes and later roadmap without the digest; grep clean outside the kept places (migration 0020 and its test, CHANGELOG, archives, `KEY_PACKAGES`, auth's Polish dictionary, fictional watched-project fixtures) — 719c43e
- [x] 1.2 Gates green: typecheck, lint (language scan), test (216 files, 1717 tests); `bash -n scripts/deploy-dry-run.sh` — 719c43e
- [x] 1.3 Pull request CI green (gates, e2e, deploy-dry-run, cli-package, context-doctor) on the final head, checked before the merge
